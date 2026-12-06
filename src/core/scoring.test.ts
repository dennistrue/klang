import { describe, it, expect } from "vitest";
import {
  EXERCISES,
  makeTargets,
  midiToHz,
  durationOf,
  targetAt,
} from "./exercises";
import { scoreAttempt, comparisonKey, FRAME_SECONDS } from "./scoring";
import { VoiceDetector, BUFFER_SIZE } from "./pitch";
import type { Exercise } from "./exercises";
import type { PitchFrame } from "./scoring";
const range = { low: 55, high: 67 };
function fixture(
  e: Exercise,
  offset: (time: number) => number | null = () => 0,
): PitchFrame[] {
  const targets = makeTargets(e, range);
  return Array.from(
    { length: Math.ceil(durationOf(targets) / FRAME_SECONDS) },
    (_, i) => {
      const time = i * FRAME_SECONDS + 0.001,
        cents = offset(time);
      return {
        time,
        hz:
          cents === null
            ? null
            : midiToHz(targetAt(targets, time)!.midi) * 2 ** (cents / 1200),
      };
    },
  );
}
const score = (e: Exercise, f: PitchFrame[]) =>
  scoreAttempt(e, makeTargets(e, range), f);
describe("versioned scoring", () => {
  for (const e of EXERCISES) {
    it(`${e.id}: perfect performance gets 100`, () => {
      const m = score(e, fixture(e));
      expect(m.score).toBe(100);
      expect(m.coverage).toBe(1);
      expect(m.accuracyCents).toBeCloseTo(0);
      expect(m.stabilityCents).toBeCloseTo(0);
    });
    it(`${e.id}: silence scores 0 with absent metrics`, () => {
      const m = score(
        e,
        fixture(e, () => null),
      );
      expect(m.score).toBe(0);
      expect(m.coverage).toBe(0);
      expect(m.accuracyCents).toBeNull();
      expect(m.stabilityCents).toBeNull();
      expect(m.onsetCents).toBeNull();
    });
    it(`${e.id}: increasing errors decrease score`, () => {
      const scores = [0, 10, 25, 50, 100].map(
        (c) =>
          score(
            e,
            fixture(e, () => c),
          ).score,
      );
      expect(scores).toEqual([...scores].sort((a, b) => b - a));
      expect(scores[0]).toBeGreaterThan(scores.at(-1)!);
    });
    it(`${e.id}: sharp and flat are scored symmetrically`, () =>
      expect(
        score(
          e,
          fixture(e, () => 25),
        ).score,
      ).toBe(
        score(
          e,
          fixture(e, () => -25),
        ).score,
      ));
  }
  it("does not treat an octave error as correct", () =>
    expect(
      score(
        EXERCISES[0],
        fixture(EXERCISES[0], () => 1200),
      ).score,
    ).toBeLessThanOrEqual(15));
  it("penalizes half-silence even with perfect remaining audio", () => {
    const m = score(
      EXERCISES[0],
      fixture(EXERCISES[0], (t) => (t < 1.5 ? null : 0)),
    );
    expect(m.score).toBe(50);
    expect(m.coverage).toBe(0.5);
  });
  it("missing an entire note cannot give a high score", () => {
    const e = EXERCISES[3];
    expect(
      score(
        e,
        fixture(e, (t) => (t < 1.5 ? 0 : null)),
      ).score,
    ).toBe(50);
  });
  it("a few perfect frames cannot earn a high score", () => {
    const e = EXERCISES[1];
    expect(score(e, fixture(e).slice(20, 25)).score).toBeLessThanOrEqual(5);
  });
  it("stability separates held offset from unstable pitch", () => {
    const e = EXERCISES[1];
    const steady = score(
        e,
        fixture(e, () => 20),
      ),
      unstable = score(
        e,
        fixture(e, (t) => (Math.floor(t / 0.05) % 2 ? 20 : -20)),
      );
    expect(steady.accuracyCents).toBeCloseTo(unstable.accuracyCents!);
    expect(steady.stabilityCents).toBeCloseTo(0);
    expect(unstable.stabilityCents).toBeGreaterThan(19);
    expect(steady.score).toBeGreaterThan(unstable.score);
  });
  it("attack specifically penalizes a scooped onset", () => {
    const e = EXERCISES[2],
      m = score(
        e,
        fixture(e, (t) => (t < 0.25 ? 80 : 0)),
      );
    expect(m.onsetCents).toBeCloseTo(80);
    expect(m.score).toBeLessThan(50);
  });
  it("find-tone allows its documented acquisition window", () => {
    const e = EXERCISES[0];
    expect(
      score(
        e,
        fixture(e, (t) => (t < 0.6 ? 60 : 0)),
      ).score,
    ).toBe(100);
  });
  it("duplicate frames and higher frame rates cannot improve scores", () => {
    const e = EXERCISES[0],
      f = fixture(e, (t) => (t < 1 ? null : 20));
    expect(
      score(
        e,
        f.flatMap((x) => [x, { ...x, time: x.time + 0.001 }]),
      ),
    ).toEqual(score(e, f));
  });
  it("empty input and invalid frequencies cannot yield NaN or score", () => {
    const e = EXERCISES[0];
    expect(score(e, []).score).toBe(0);
    expect(
      score(e, [
        { time: NaN, hz: 440 },
        { time: 0, hz: NaN },
        { time: 0.1, hz: Infinity },
        { time: 0.2, hz: -2 },
        { time: -1, hz: 440 },
        { time: 5, hz: 440 },
      ]).score,
    ).toBe(0);
  });
  it("comparison keys separate target pitches and exercises", () => {
    const e = EXERCISES[0];
    expect(comparisonKey(e, makeTargets(e, range))).not.toBe(
      comparisonKey(e, makeTargets(e, { low: 60, high: 72 })),
    );
    expect(comparisonKey(e, makeTargets(e, range))).not.toBe(
      comparisonKey(EXERCISES[1], makeTargets(EXERCISES[1], range)),
    );
  });
  it("full synthesized audio detection flows through to a high melody score", () => {
    const e = EXERCISES[6],
      detector = new VoiceDetector();
    const frames = fixture(e).map((f) => ({
      ...f,
      hz: detector.detect(
        Float32Array.from(
          { length: BUFFER_SIZE },
          (_, i) => 0.2 * Math.sin((2 * Math.PI * f.hz! * i) / 48000),
        ),
        48000,
      ),
    }));
    expect(score(e, frames).score).toBe(100);
  });
});
describe("exercise register bounds", () => {
  for (const e of EXERCISES)
    it(`${e.id}: fits every supported register`, () => {
      for (let low = 36; low <= 77; low++)
        for (let high = low + 7; high <= 84; high++) {
          const t = makeTargets(e, { low, high });
          expect(t.every((n) => n.midi >= low && n.midi <= high)).toBe(true);
          expect(t.map((n) => n.midi - t[0].midi)).toEqual(e.offsets);
        }
    });
  it("rejects invalid ranges", () => {
    expect(() => makeTargets(EXERCISES[6], { low: 60, high: 61 })).toThrow();
    expect(() => makeTargets(EXERCISES[0], { low: NaN, high: 72 })).toThrow();
  });
});
