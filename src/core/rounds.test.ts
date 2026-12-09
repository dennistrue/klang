import { describe, expect, it } from "vitest";
import { EXERCISES, makeTargets } from "./exercises";
import { comparisonKey } from "./scoring";
import { makeRound, makeVariants } from "./rounds";

describe("five-sequence rounds", () => {
  it.each(EXERCISES)(
    "$id stays unique, timed and in range for every supported register",
    (exercise) => {
      for (let low = 36; low <= 77; low++) {
        for (let high = low + 7; high <= 84; high++) {
          const range = { low, high },
            variants = makeVariants(exercise, range);
          expect(variants).toHaveLength(5);
          expect(
            new Set(variants.map((v) => comparisonKey(exercise, v))).size,
          ).toBe(5);
          expect(variants[0]).toEqual(makeTargets(exercise, range));
          for (const targets of variants) {
            expect(targets).toHaveLength(exercise.offsets.length);
            targets.forEach((t, i) => {
              expect(t.midi).toBeGreaterThanOrEqual(low);
              expect(t.midi).toBeLessThanOrEqual(high);
              expect(t.start).toBe(i * exercise.seconds);
              expect(t.duration).toBe(exercise.seconds);
            });
          }
        }
      }
    },
  );
  it("shuffles the whole bank without changing comparison keys or mutating later rounds", () => {
    const exercise = EXERCISES[6],
      range = { low: 55, high: 67 };
    const bank = makeVariants(exercise, range),
      shuffled = makeRound(exercise, range, () => 0);
    expect(shuffled).not.toEqual(bank);
    expect(shuffled.map((v) => comparisonKey(exercise, v)).sort()).toEqual(
      bank.map((v) => comparisonKey(exercise, v)).sort(),
    );
    shuffled[0][0].midi = 999;
    expect(makeVariants(exercise, range)).toEqual(bank);
    expect(makeRound(exercise, range, () => 0.9999)).toEqual(bank);
  });
  it("rejects unsupported registers instead of placing notes outside them", () => {
    for (const range of [
      { low: 55, high: 54 },
      { low: 35, high: 55 },
      { low: 70, high: 85 },
      { low: 55.5, high: 67 },
    ]) {
      expect(() => makeRound(EXERCISES[0], range)).toThrow();
    }
  });
});
