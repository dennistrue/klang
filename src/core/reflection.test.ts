import { it, expect } from "vitest";
import { measuredPrecision } from "./reflection";
import type { Metrics } from "./scoring";
const m = (cents: number | null, coverage = 1): Metrics => ({
  accuracyCents: cents,
  coverage,
  score: 80,
  accuracy: 80,
  stability: 80,
  onset: 80,
  stabilityCents: 0,
  onsetCents: 0,
});
it("compares session precision at explicit boundaries without modifying singing scores", () => {
  const metrics = [m(10), m(40)];
  const before = structuredClone(metrics);
  expect(measuredPrecision(metrics)).toEqual({ cents: 25, band: 0 });
  expect(measuredPrecision([m(25.1)])?.band).toBe(1);
  expect(measuredPrecision([m(75)])?.band).toBe(1);
  expect(measuredPrecision([m(75.1)])?.band).toBe(2);
  expect(metrics).toEqual(before);
});
it("does not give a precision judgment when input is missing or incomplete", () => {
  expect(measuredPrecision([])).toBeNull();
  expect(measuredPrecision([m(null)])).toBeNull();
  expect(measuredPrecision([m(0), m(0, 0.89)])).toBeNull();
  expect(measuredPrecision([m(0, 0.9)])?.band).toBe(0);
});
