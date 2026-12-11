import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  makeEvidence,
  measureTake,
  exactHistoryKey,
  conditionsKey,
  validEvidence,
  canonical,
} from "./evidence";
import { EXERCISES, makeTargets, midiToHz } from "./exercises";
import { GAME_IDS, gameExercise, makeGameRound, scoreGame } from "./games";
import { attempt, range, seeded } from "./learning.test-helper";
import { loadHistory, saveAttempt } from "./storage";
import { variedHistoryKey } from "./practice";
import { skillProgress, stepById } from "./curriculum";
import type { Target } from "./exercises";
import type { PitchFrame } from "./scoring";
const frames = (ts: Target[], errors = [0]): PitchFrame[] =>
  ts.flatMap((t, j) =>
    Array.from({ length: Math.round(t.duration / 0.05) }, (_, i) => ({
      time: t.start + i * 0.05,
      hz: midiToHz(t.midi + errors[j % errors.length] / 100),
    })),
  );
const store = new Map<string, string>();
beforeEach(() => {
  store.clear();
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => store.set(k, v),
  });
});
function measured() {
  const a = attempt(),
    ex = EXERCISES[0],
    ts = makeTargets(ex, range);
  a.evidence = makeEvidence(ex, ts, frames(ts), {
    presentation: "full",
    monitorLevel: 0,
    reference: "session",
    cue: { targets: ts },
  });
  return a;
}
describe("durable, comparable measurements", () => {
  it("keeps signed bias separate from absolute error, handles missing and duplicated frames", () => {
    const ts = [{ midi: 60, start: 1, duration: 2 }],
      ex = EXERCISES[0];
    const f = frames(ts).map((v, i) => ({
      ...v,
      hz: midiToHz(60 + (i % 2 ? 0.6 : -0.6)),
    }));
    const m = measureTake(ex, ts, f);
    expect(m.notes[0].signedCents).toBeCloseTo(0);
    expect(m.notes[0].absoluteCents).toBeCloseTo(60);
    expect(m.notes[0].metrics.stabilityCents).toBeCloseTo(60);
    expect(m.metrics.coverage).toBe(1);
    expect(measureTake(ex, ts, [...f, ...f, { time: NaN, hz: 440 }])).toEqual(
      m,
    );
    const late = measureTake(
      ex,
      ts,
      f.filter((v) => v.time >= 1.5),
    );
    expect(late.notes[0].onsetDelaySeconds).toBe(0.5);
    expect(late.metrics.coverage).toBe(0.75);
    expect(measureTake(ex, ts, []).notes[0]).toMatchObject({
      signedCents: null,
      absoluteCents: null,
      onsetDelaySeconds: null,
      metrics: { score: 0, coverage: 0 },
    });
  });
  it("stores bounded, independent snapshots for every game tier and preserves gaps/context", () => {
    for (const id of GAME_IDS)
      for (const tier of [1, 2, 3]) {
        const trial = makeGameRound(id, tier, range, [], seeded())[0],
          ex = gameExercise(id, tier),
          f = frames(trial.targets);
        const result = scoreGame(
          trial,
          f,
          id === "detective"
            ? {
                frames: f,
                judgments: trial.targets.map(() => "close"),
                ...(tier === 3 ? { focus: -1 } : {}),
              }
            : undefined,
        );
        const a = attempt(`${id}-${tier}`);
        a.metrics = result.metrics;
        a.game = result.game;
        a.evidence = makeEvidence(ex, trial.targets, f, {
          challenge: trial.game,
          presentation: `${id}:${tier}:v1`,
          monitorLevel: 0,
          reference: "session",
          ...(id === "detective"
            ? { firstFrames: f, firstAudio: { monitorLevel: 0 } }
            : {}),
        });
        expect(validEvidence(a.evidence), `${id}/${tier}`).toBe(true);
        saveAttempt(a);
        expect(a.evidence.take.notes).toHaveLength(trial.targets.length);
        expect(a.evidence.take.metrics.coverage).toBe(1);
        const copy = structuredClone(a.evidence);
        trial.targets[0].midi++;
        trial.game.reference[0].midi++;
        expect(a.evidence).toEqual(copy);
      }
    expect(loadHistory().attempts).toHaveLength(21);
    expect(loadHistory().warning).toBe("");
  });
  it("isolates task timing, original phrases, backing and distraction in exact comparisons", () => {
    const a = measured(),
      b = structuredClone(a);
    b.evidence!.targets[0].start += 1;
    expect(exactHistoryKey(a)).not.toBe(exactHistoryKey(b));
    expect(conditionsKey(a)).toBe(conditionsKey(b));
    b.evidence = structuredClone(a.evidence!);
    b.evidence.schedule!.backing = [{ midi: 48, start: 0, duration: 3 }];
    expect(exactHistoryKey(a)).not.toBe(exactHistoryKey(b));
    const legacy = attempt("memory-3");
    const alternate = structuredClone(legacy);
    alternate.game!.signature += "different distraction";
    expect(exactHistoryKey(legacy)).not.toBe(exactHistoryKey(alternate));
    expect(variedHistoryKey(legacy)).toBe(variedHistoryKey(alternate));
  });
  it("separates recorded aid, scoring, range, monitoring, first-take audio and calibration conditions", () => {
    const a = measured();
    const changes: ((b: typeof a) => void)[] = [
      (b) => {
        b.practice!.curriculum!.aids!.piano = "throughout";
      },
      (b) => {
        b.practice!.curriculum!.protocol = "new protocol";
      },
      (b) => {
        b.practice!.range.low++;
      },
      (b) => {
        b.evidence!.scoring.settle += 0.1;
      },
      (b) => {
        b.evidence!.monitorLevel = 0.25;
      },
      (b) => {
        b.evidence!.presentation = "after";
      },
      (b) => {
        b.evidence!.firstAudio = { monitorLevel: 0.4 };
      },
      (b) => {
        b.sync = {
          id: "same-id",
          enabled: true,
          playbackMs: 100,
          captureOutputMs: 200,
          inputMs: 0,
          inputMeasured: false,
          savedAt: "2026-12-10T09:00:00Z",
        };
      },
    ];
    for (const mutate of changes) {
      const b = structuredClone(a);
      mutate(b);
      expect(variedHistoryKey(b)).not.toBe(variedHistoryKey(a));
      expect(exactHistoryKey(b)).not.toBe(exactHistoryKey(a));
    }
    const b = structuredClone(a);
    b.id = "new";
    b.date = "2026-12-10T10:00:00Z";
    b.practice!.curriculum!.source = "path";
    b.practice!.curriculum!.session = "other";
    b.practice!.curriculum!.task = "other";
    expect(variedHistoryKey(b)).toBe(variedHistoryKey(a));
    expect(canonical({ z: 1, a: 2 })).toBe(canonical({ a: 2, z: 1 }));
  });
  it("retains legacy data and medals without inventing retrospective evidence", () => {
    const old = ["C4", "D4", "E4"].map((n) => attempt("match-1", n, 85));
    old.forEach(saveAttempt);
    const before = JSON.stringify(old);
    const a = measured();
    saveAttempt(a);
    expect(JSON.stringify(loadHistory().attempts.slice(0, 3))).toBe(before);
    expect(
      skillProgress(stepById("match-1")!, loadHistory().attempts, range).medal,
    ).toBe("bronze");
    expect(variedHistoryKey(a)).not.toBe(variedHistoryKey(old[0]));
    saveAttempt(a);
    expect(loadHistory().attempts).toHaveLength(4);
  });
  it("rejects malformed or contradictory new evidence without overwriting existing history", () => {
    saveAttempt(attempt());
    const before = store.get("klang.history.v1");
    for (const mutate of [
      (a: ReturnType<typeof measured>) => {
        a.evidence!.targets[0].duration = -1;
      },
      (a: ReturnType<typeof measured>) => {
        a.evidence!.take.notes = [];
      },
      (a: ReturnType<typeof measured>) => {
        a.evidence!.take.notes[0].metrics.coverage = 2;
      },
      (a: ReturnType<typeof measured>) => {
        a.evidence!.schedule!.responseSeconds = NaN;
      },
    ]) {
      const a = measured();
      mutate(a);
      expect(() => saveAttempt(a)).toThrow(/invalid/);
      expect(store.get("klang.history.v1")).toBe(before);
    }
  });
});
describe("Detective correction with equal rules", () => {
  it.each([1, 2, 3])(
    "reports zero for identical tier %s takes, independent of judgment caps",
    (tier) => {
      const t = makeGameRound("detective", tier, range, [], seeded())[0];
      for (const errors of [[0], [55, 0, 0], [100], [-55, 30, 10]]) {
        const f = frames(t.targets, errors),
          result = scoreGame(t, f, {
            frames: f,
            judgments: t.targets.map(() => "close"),
            ...(tier === 3 ? { focus: -1 } : {}),
          });
        expect(result.game.correctionGain).toBe(0);
        expect(result.game.correctedScore).toBe(result.game.firstScore);
        if (errors[0] === 55 && tier === 3) {
          expect(result.game.firstScore).toBeGreaterThan(79);
          expect(result.metrics.score).toBe(79);
        }
      }
    },
  );
  it("reports symmetric improvement/decline and records raw pitch score separately from completion", () => {
    const t = makeGameRound("detective", 1, range, [], seeded())[0],
      good = frames(t.targets),
      bad = frames(t.targets, [60]);
    const up = scoreGame(t, good, { frames: bad, judgments: ["low"] });
    const down = scoreGame(t, bad, { frames: good, judgments: ["close"] });
    expect(up.game.correctionGain).toBe(-down.game.correctionGain!);
    expect(up.game.correctedScore).toBe(100);
    expect(up.metrics.score).toBe(79);
  });
});

it("keeps support timbres apart and recognizes recordings from before the selector as piano", () => {
  const piano = measured(),
    sine = structuredClone(piano),
    previous = structuredClone(piano);
  sine.evidence!.sound = "sine";
  delete previous.evidence!.sound;
  expect(exactHistoryKey(previous)).toBe(exactHistoryKey(piano));
  expect(exactHistoryKey(piano)).not.toBe(exactHistoryKey(sine));
  expect(variedHistoryKey(piano)).not.toBe(variedHistoryKey(sine));
});
