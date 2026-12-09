import { describe, expect, it } from "vitest";
import { EXERCISES, midiToHz } from "./exercises";
import { makePracticeRound, sequenceName, variedHistoryKey } from "./practice";
import { makeVariants } from "./rounds";
import { comparisonKey, scoreAttempt } from "./scoring";
import type { Attempt } from "./storage";
const seeded = (seed: number) => () => {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 4294967296;
};
const ranges = [
  { low: 36, high: 43 },
  { low: 77, high: 84 },
  { low: 55, high: 67 },
  { low: 36, high: 84 },
];

describe("varied practice", () => {
  it.each(EXERCISES)(
    "$id keeps range, difficulty, unique tasks and perfect-score timing",
    (exercise) => {
      for (const range of ranges)
        for (const rng of [() => 0, () => 0.999999, seeded(17), seeded(42)]) {
          const round = makePracticeRound(exercise, range, [], rng);
          expect(round).toHaveLength(5);
          expect(new Set(round.map(sequenceName)).size).toBe(5);
          for (const notes of round) {
            expect(notes.length).toBe(exercise.offsets.length);
            notes.forEach((t, i) => {
              expect(Number.isInteger(t.midi)).toBe(true);
              expect(t.midi).toBeGreaterThanOrEqual(range.low);
              expect(t.midi).toBeLessThanOrEqual(range.high);
              expect(t.start).toBe(i * exercise.seconds);
              expect(t.duration).toBe(exercise.seconds);
              if (i) {
                const step = Math.abs(t.midi - notes[i - 1].midi);
                expect(step).toBeGreaterThan(0);
                expect(step).toBeLessThanOrEqual(
                  notes.length > 2
                    ? 4
                    : exercise.pattern === "small" || exercise.id === "small"
                      ? 3
                      : 7,
                );
                if (exercise.id === "large")
                  expect(step).toBeGreaterThanOrEqual(4);
              }
            });
            if (notes.length > 2) {
              expect(
                new Set(notes.map((t) => t.midi)).size,
              ).toBeGreaterThanOrEqual(3);
              expect(
                Math.max(...notes.map((t) => t.midi)) -
                  Math.min(...notes.map((t) => t.midi)),
              ).toBeLessThanOrEqual(7);
            }
            const frames = notes.flatMap((t) =>
              Array.from({ length: Math.round(t.duration / 0.05) }, (_, i) => ({
                time: t.start + i * 0.05 + 0.025,
                hz: midiToHz(t.midi),
              })),
            );
            expect(scoreAttempt(exercise, notes, frames).score).toBe(100);
          }
          if (exercise.offsets.length > 1) {
            expect(round.some((t) => t[1].midi > t[0].midi)).toBe(true);
            expect(round.some((t) => t[1].midi < t[0].midi)).toBe(true);
          }
        }
    },
  );
  it.each(EXERCISES)(
    "$id generates beyond the original bank and reduces recent repeats",
    (exercise) => {
      const range = { low: 55, high: 67 };
      const bank = makeVariants(exercise, range).map(sequenceName);
      const rng = seeded(19),
        seen = new Set<string>();
      let recent: string[] = [];
      for (let i = 0; i < 20; i++) {
        const round = makePracticeRound(exercise, range, recent, rng);
        const names = round.map(sequenceName);
        if (recent.length) expect(names[0]).not.toBe(recent.at(-1));
        // In this register every pitch band/contour has enough alternatives.
        if (exercise.offsets.length === 1)
          expect(names.every((n) => !recent.includes(n))).toBe(true);
        names.forEach((n) => seen.add(n));
        recent = names;
      }
      expect(seen.size).toBeGreaterThan(
        exercise.offsets.length === 1 ? 10 : 30,
      );
      expect([...seen].some((n) => !bank.includes(n))).toBe(true);
      expect(makeVariants(exercise, range).map(sequenceName)).toEqual(bank);
    },
  );
  it("rejects unsupported registers and does not mutate prior rounds", () => {
    for (const range of [
      { low: 55, high: 54 },
      { low: 35, high: 55 },
      { low: 70, high: 85 },
      { low: 55.5, high: 67 },
    ]) {
      expect(() => makePracticeRound(EXERCISES[0], range)).toThrow();
    }
    const first = makePracticeRound(EXERCISES[6], ranges[2], [], seeded(1));
    const snapshot = structuredClone(first);
    makePracticeRound(
      EXERCISES[6],
      ranges[2],
      first.map(sequenceName),
      seeded(1),
    );
    expect(first).toEqual(snapshot);
    expect(comparisonKey(EXERCISES[6], first[0])).toBe(
      comparisonKey(EXERCISES[6], snapshot[0]),
    );
  });
  it("separates varied trends by range, generator, scoring, monitoring and sync", () => {
    const a = {
      exerciseId: "match",
      version: 2,
      practice: { mode: "varied", range: ranges[2], generator: 1 },
    } as Attempt;
    const key = variedHistoryKey(a);
    expect(key).toBeTruthy();
    for (const change of [
      { practice: undefined },
      { practice: { ...a.practice!, mode: "fixed" as const } },
      { exerciseId: "guided-hold" },
      { version: 3 },
      { monitoring: true },
      { practice: { ...a.practice!, range: ranges[0] } },
      { practice: { ...a.practice!, generator: 2 } },
      {
        sync: {
          id: "different",
          enabled: true,
          playbackMs: 200,
          captureOutputMs: 300,
          inputMs: 200,
          inputMeasured: true,
          savedAt: new Date().toISOString(),
        },
      },
    ])
      expect(variedHistoryKey({ ...a, ...change })).not.toBe(key);
  });
});
