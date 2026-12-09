import { describe, it, expect } from "vitest";
import {
  GAME_IDS,
  makeGameRound,
  validGameTrial,
  scoreGame,
  gameNoteMeasurements,
  judgePitch,
  isGameResult,
} from "./games";
import type { GameTrial, PitchJudgment } from "./games";
import { midiToHz } from "./exercises";
import type { PitchFrame } from "./scoring";
import { sessionTimeline, sessionPosition } from "./session";

const range = { low: 55, high: 67 };
function seeded(seed = 123) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
}
function framesFor(trial: GameTrial, offset = 0, glide = true): PitchFrame[] {
  return Array.from(
    { length: Math.ceil(trial.game.responseSeconds / 0.025) },
    (_, i) => {
      const time = i * 0.025;
      const target = trial.targets.find(
        (t) => time + 1e-8 >= t.start && time < t.start + t.duration - 1e-8,
      );
      let midi = target?.midi;
      if (
        midi === undefined &&
        glide &&
        trial.game.format === "glide" &&
        time >= 0.8 &&
        time < 3
      )
        midi =
          trial.targets[0].midi +
          ((trial.targets[1].midi - trial.targets[0].midi) * (time - 0.8)) /
            2.2;
      return {
        time,
        hz: midi === undefined ? null : midiToHz(midi + offset / 100),
      };
    },
  );
}
describe("seven distinct game protocols", () => {
  it("accepts different connected glide shapes without requiring a drawn curve", () => {
    for (const trial of makeGameRound("glide", 3, range, [], seeded())) {
      for (const power of [0.5, 1, 2]) {
        const frames = framesFor(trial).map((f) => {
          if (f.time < 0.8 || f.time >= 3) return f;
          const progress = ((f.time - 0.8) / 2.2) ** power;
          return {
            ...f,
            hz: midiToHz(
              trial.targets[0].midi +
                progress * (trial.targets[1].midi - trial.targets[0].midi),
            ),
          };
        });
        const result = scoreGame(trial, frames);
        expect(result.metrics.score).toBeGreaterThanOrEqual(95);
        expect(result.game.movementCoverage).toBe(1);
      }
    }
  });
  it("generates five different bounded challenges at all 21 levels, even with a constant RNG and a narrow range", () => {
    for (const voice of [{ low: 36, high: 43 }, range, { low: 77, high: 84 }])
      for (const format of GAME_IDS)
        for (const tier of [1, 2, 3])
          for (const random of [() => 0, () => 0.99999, seeded()]) {
            const trials = makeGameRound(format, tier, voice, [], random);
            expect(trials).toHaveLength(5);
            expect(new Set(trials.map((t) => t.game.signature)).size).toBe(5);
            for (const trial of trials) {
              expect(
                validGameTrial(trial, voice, format, tier),
                `${format} ${tier}`,
              ).toBe(true);
              expect(
                trial.targets.every(
                  (t) => t.midi >= voice.low && t.midi <= voice.high,
                ),
              ).toBe(true);
            }
          }
  });
  it("rejects malformed or out-of-range cached challenges", () => {
    const t = makeGameRound("memory", 1, range)[0];
    for (const mutation of [
      (t: GameTrial) => {
        t.targets[0].midi = range.high + 1;
      },
      (t: GameTrial) => {
        t.game.responseSeconds = 0;
      },
      (t: GameTrial) => {
        t.game.between = [{ midi: 60, start: 5, duration: 1 }];
      },
      (t: GameTrial) => {
        t.game.reference = [];
      },
      (t: GameTrial) => {
        t.game.holes = [100];
      },
    ]) {
      const broken = structuredClone(t);
      mutation(broken);
      expect(validGameTrial(broken, range, "memory", 1)).toBe(false);
    }
  });
  it("rejects cached challenges that change the skill or reveal the answer", () => {
    for (const [format, tier, mutate] of [
      [
        "memory",
        2,
        (t: GameTrial) => {
          t.game.prepare = 1.5;
        },
      ],
      [
        "memory",
        3,
        (t: GameTrial) => {
          t.game.between[0].midi = t.targets[0].midi;
        },
      ],
      [
        "transpose",
        1,
        (t: GameTrial) => {
          t.game.shift = 0;
        },
      ],
      [
        "missing",
        3,
        (t: GameTrial) => {
          t.game.backing.push(t.targets[0]);
        },
      ],
      [
        "harmony",
        2,
        (t: GameTrial) => {
          t.game.reference = [...t.targets];
        },
      ],
      [
        "ground",
        1,
        (t: GameTrial) => {
          t.game.backing[0].midi = t.targets[0].midi;
        },
      ],
      [
        "glide",
        1,
        (t: GameTrial) => {
          t.targets[1].start = 1;
        },
      ],
    ] as const) {
      const trial = makeGameRound(format, tier, range)[0];
      mutate(trial);
      expect(validGameTrial(trial, range, format, tier)).toBe(false);
    }
    const result = scoreGame(makeGameRound("memory", 1, range)[0], []).game;
    for (const patch of [
      { focusedNote: 10 },
      { movementCoverage: 2 },
      { firstScore: 200 },
      { correctionGain: Infinity },
    ])
      expect(isGameResult({ ...result, ...patch })).toBe(false);
  });
  it("transposes the entire answer from a genuinely different heard phrase", () => {
    for (const tier of [1, 2, 3])
      for (const t of makeGameRound("transpose", tier, range)) {
        expect(t.game.shift).not.toBe(0);
        expect(t.targets.map((n) => n.midi)).toEqual(
          t.game.reference.map((n) => n.midi + t.game.shift),
        );
        expect(t.game.between[0].midi).toBe(t.targets[0].midi);
        expect(scoreGame(t, framesFor(t)).metrics.score).toBe(100);
        expect(
          scoreGame(t, framesFor(t, -100 * t.game.shift)).metrics.score,
        ).toBeLessThan(80);
      }
  });
  it("scores only missing vocal slots, and cannot reward the piano or silence in those slots", () => {
    for (const tier of [1, 2, 3])
      for (const t of makeGameRound("missing", tier, range)) {
        expect(t.game.holes).toHaveLength(tier === 3 ? 2 : 1);
        const correct = scoreGame(t, framesFor(t));
        expect(correct.metrics.coverage).toBe(1);
        expect(correct.metrics.score).toBe(100);
        for (const voice of t.targets)
          for (const piano of t.game.backing)
            expect(
              piano.start + piano.duration <= voice.start - 0.79 ||
                voice.start + voice.duration <= piano.start - 0.79,
            ).toBe(true);
        const pianoOnly = framesFor(t).map((f) => {
          const p = t.game.backing.find(
            (n) => f.time >= n.start && f.time < n.start + n.duration,
          );
          return { time: f.time, hz: p ? midiToHz(p.midi) : null };
        });
        expect(scoreGame(t, pianoOnly).metrics.coverage).toBe(0);
        expect(scoreGame(t, pianoOnly).metrics.score).toBe(0);
      }
  });
  it("keeps independent accompaniment separate from the sung targets", () => {
    for (const format of ["ground", "harmony"] as const)
      for (const tier of [1, 2, 3])
        for (const t of makeGameRound(format, tier, range)) {
          expect(t.game.backing.length).toBeGreaterThan(0);
          for (const a of t.targets)
            for (const b of t.game.backing.filter(
              (b) =>
                b.start < a.start + a.duration &&
                b.start + b.duration > a.start,
            ))
              expect(b.midi).not.toBe(a.midi);
          expect(scoreGame(t, framesFor(t)).metrics.score).toBe(100);
          expect(scoreGame(t, framesFor(t, 100)).metrics.score).toBeLessThan(
            80,
          );
          if (format === "harmony" && tier === 2)
            expect(
              t.game.reference.every((n) => n.midi !== t.targets[0].midi),
            ).toBe(true);
          if (format === "harmony" && tier === 3)
            expect(t.game.reference).toHaveLength(1);
        }
  });
  it("keeps memory gaps real and never replays the target after them", () => {
    for (const tier of [1, 2, 3])
      for (const t of makeGameRound("memory", tier, range)) {
        expect(t.game.prepare).toBe([2, 4, 6][tier - 1]);
        expect(t.game.backing).toEqual([]);
        expect(t.game.between.every((n) => n.midi !== t.targets[0].midi)).toBe(
          true,
        );
        const windows = sessionTimeline([
          {
            targets: t.targets,
            referenceTargets: t.game.reference,
            prepareSeconds: t.game.prepare,
            responseSeconds: t.game.responseSeconds,
          },
        ]);
        expect(windows[0].sing - windows[0].referenceEnd).toBe(t.game.prepare);
        expect(sessionPosition(windows, windows[0].sing - 0.1).phase).toBe(
          "prepare",
        );
      }
  });
  it("requires a voiced continuous glide as well as an accurate landing", () => {
    for (const tier of [1, 2, 3])
      for (const t of makeGameRound("glide", tier, range)) {
        const good = scoreGame(t, framesFor(t));
        expect(good.metrics.score).toBe(100);
        expect(good.game.movementCoverage).toBeCloseTo(1);
        expect(scoreGame(t, framesFor(t, 0, false)).metrics.score).toBeLessThan(
          80,
        );
        const jump = framesFor(t).map((f) =>
          f.time >= 0.8 && f.time < 3
            ? {
                time: f.time,
                hz: midiToHz(
                  f.time < 1.8 ? t.targets[0].midi : t.targets[1].midi,
                ),
              }
            : f,
        );
        expect(scoreGame(t, jump).metrics.score).toBeLessThan(80);
        expect(scoreGame(t, framesFor(t, 1200)).metrics.score).toBeLessThan(80);
      }
  });
  it("cannot hide an omitted note behind an otherwise excellent phrase", () => {
    const t = makeGameRound("transpose", 3, range)[0];
    const missing = framesFor(t).map((f) =>
      f.time >= t.targets[2].start &&
      f.time < t.targets[2].start + t.targets[2].duration
        ? { ...f, hz: null }
        : f,
    );
    expect(scoreGame(t, missing).metrics.score).toBeLessThan(80);
    const duplicated = missing.flatMap((f) => [f, f, f, f]);
    expect(scoreGame(t, duplicated).metrics).toEqual(
      scoreGame(t, missing).metrics,
    );
  });
});
describe("listen, judge, then repair", () => {
  it("measures judgment separately and requires both judgment and singing for mastery", () => {
    const t = makeGameRound("detective", 1, range)[0];
    const first = framesFor(t, 65),
      corrected = framesFor(t);
    const good = scoreGame(t, corrected, {
      frames: first,
      judgments: ["high"],
    });
    expect(good.metrics.score).toBe(100);
    expect(good.game.judgmentAccuracy).toBe(100);
    expect(good.game.correctionGain).toBeGreaterThan(0);
    expect(isGameResult(good.game)).toBe(true);
    expect(
      scoreGame(t, corrected, { frames: first, judgments: ["low"] }).metrics
        .score,
    ).toBeLessThan(80);
    expect(
      scoreGame(t, first, { frames: first, judgments: ["high"] }).metrics.score,
    ).toBeLessThan(80);
    expect(scoreGame(t, corrected).metrics.score).toBeLessThan(80);
  });
  it("does not interpret missing voice or cancelling sharp/flat errors as an in-tune first take", () => {
    const t = makeGameRound("detective", 1, range)[0];
    const silent = framesFor(t).map((f) => ({ ...f, hz: null }));
    expect(
      scoreGame(t, framesFor(t), { frames: silent, judgments: ["close"] }).game
        .judgmentAccuracy,
    ).toBeNull();
    const unstable = framesFor(t).map((f, i) => ({
      ...f,
      hz: midiToHz(t.targets[0].midi + (Math.floor(i / 2) % 2 ? 1 : -1)),
    }));
    expect(
      scoreGame(t, framesFor(t), { frames: unstable, judgments: ["close"] })
        .game.judgmentAccuracy,
    ).toBeNull();
    expect(judgePitch(null, 1)).toBeNull();
    expect(judgePitch(0, 0.5)).toBeNull();
    expect(judgePitch(-26, 1)).toBe("low");
    expect(judgePitch(25, 1)).toBe("close");
    expect(judgePitch(26, 1)).toBe("high");
  });
  it("lets the advanced game judge the weakest note, without pretending the other notes were judged", () => {
    const t = makeGameRound("detective", 3, range)[0],
      correct = framesFor(t);
    const first = correct.map((f) =>
      f.hz &&
      f.time >= t.targets[1].start &&
      f.time < t.targets[1].start + t.targets[1].duration
        ? { ...f, hz: f.hz * 2 ** (0.7 / 12) }
        : f,
    );
    const answers: PitchJudgment[] = ["close", "high", "close"];
    expect(
      scoreGame(t, correct, { frames: first, judgments: answers, focus: 1 })
        .game.judgmentAccuracy,
    ).toBe(100);
    expect(
      scoreGame(t, correct, { frames: first, judgments: answers, focus: 0 })
        .game.judgmentAccuracy,
    ).toBe(0);
    expect(
      scoreGame(t, correct, { frames: first, judgments: answers, focus: -1 })
        .game.judgmentAccuracy,
    ).toBe(0);
    expect(
      scoreGame(t, correct, {
        frames: correct,
        judgments: ["close", "close", "close"],
        focus: -1,
      }).game.judgmentAccuracy,
    ).toBe(100);
    expect(gameNoteMeasurements(t.targets, first)[1].signed).toBeCloseTo(70);
  });
});
