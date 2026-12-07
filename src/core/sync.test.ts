import { beforeEach, expect, it, vi } from "vitest";
import {
  calibrationClick,
  CALIBRATION_PULSES,
  CALIBRATION_SECONDS,
  measureDelay,
  inputDelay,
} from "./calibration";
import {
  effectiveSync,
  loadSync,
  NO_SYNC,
  saveSync,
  singingTiming,
} from "./sync";
import { EXERCISES, makeTargets } from "./exercises";
import { comparisonKey } from "./scoring";
const profile = {
  id: "headphones-one",
  enabled: true,
  playbackMs: 280,
  captureOutputMs: 160,
  inputMs: 230,
  inputMeasured: true,
  savedAt: "2026-12-07T12:00:00Z",
};
const store = new Map<string, string>();
beforeEach(() => {
  store.clear();
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => store.set(k, v),
  });
  vi.stubGlobal("window", { dispatchEvent: vi.fn() });
});
function recording(rate: number, delays: number[], noisy = false) {
  const pcm = new Float32Array(Math.round(CALIBRATION_SECONDS * rate)),
    click = calibrationClick(rate);
  let seed = 123;
  if (noisy)
    for (let i = 0; i < pcm.length; i++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) | 0;
      pcm[i] = (seed / 2147483648) * 0.004;
    }
  for (let n = 0; n < delays.length; n++) {
    const offset = Math.round(
      (CALIBRATION_PULSES[n] + delays[n] / 1000) * rate,
    );
    for (let i = 0; i < click.length; i++)
      if (offset + i < pcm.length) {
        pcm[offset + i] += click[i] * 0.17;
        if (noisy && offset + i + Math.round(0.02 * rate) < pcm.length)
          pcm[offset + i + Math.round(0.02 * rate)] += click[i] * 0.04;
      }
  }
  return pcm;
}
it.each([44100, 48000])(
  "measures acoustic delays at %s Hz despite noise and a quieter echo",
  (rate) => {
    for (const ms of [0, 80, 240, 600, 1100]) {
      const result = measureDelay(
        recording(rate, [ms, ms, ms, ms, ms], true),
        rate,
      );
      expect(Math.abs(result.roundTripMs - ms)).toBeLessThanOrEqual(1);
      expect(result.pulses).toBe(5);
      expect(result.spreadMs).toBeLessThanOrEqual(1);
    }
  },
);
it("accepts one missed pulse but rejects silence, insufficient and inconsistent measurements", () => {
  expect(
    measureDelay(recording(48000, [200, 200, 200, 200]), 48000).pulses,
  ).toBe(4);
  expect(() => measureDelay(recording(48000, []), 48000)).toThrow("tydeligt");
  expect(() => measureDelay(recording(48000, [200, 200, 200]), 48000)).toThrow(
    "tydeligt",
  );
  expect(() =>
    measureDelay(recording(48000, [0, 100, 200, 300, 400]), 48000),
  ).toThrow("varierede");
});
it("derives input latency only from a physically consistent round trip", () => {
  expect(inputDelay({ roundTripMs: 390, spreadMs: 2, pulses: 5 }, 160)).toBe(
    230,
  );
  expect(() =>
    inputDelay({ roundTripMs: 100, spreadMs: 2, pulses: 5 }, 250),
  ).toThrow("passer ikke");
});
it("places capture after the heard accompaniment plus input delay without trimming the last note", () => {
  const guided = singingTiming(10, 48000, profile, true),
    solo = singingTiming(10, 48000, profile, false);
  expect(guided.outputStart).toBe(13);
  expect(guided.heardStart).toBeCloseTo(13.16);
  expect(guided.captureFrame / 48000).toBeCloseTo(13.39, 4);
  expect(solo.heardStart).toBe(13);
  expect(solo.captureFrame / 48000).toBeCloseTo(13.23, 4);
  expect(singingTiming(10, 48000, NO_SYNC, true)).toEqual({
    outputStart: 13,
    heardStart: 13,
    captureFrame: 624000,
  });
});
it("preserves old history and separates calibration revisions and accompanied exercises", () => {
  const exercise = EXERCISES[0],
    targets = makeTargets(exercise, { low: 55, high: 67 });
  expect(comparisonKey(exercise, targets, false)).toBe("v2:match:61/3");
  expect(comparisonKey(exercise, targets, false, profile)).toBe(
    "v2:match:61/3:sync-headphones-one",
  );
  expect(
    comparisonKey(exercise, targets, true, { ...profile, id: "two" }),
  ).toContain(":monitor:sync-two");
  expect(EXERCISES.filter((e) => e.accompanied)).toHaveLength(4);
});
it("persists valid calibration and rejects corrupt, unbounded and disabled values", () => {
  expect(loadSync()).toEqual(NO_SYNC);
  saveSync(profile);
  expect(loadSync()).toEqual(profile);
  expect(effectiveSync({ ...profile, enabled: false })).toEqual(NO_SYNC);
  for (const value of [
    "bad",
    { ...profile, inputMs: 1001 },
    { ...profile, playbackMs: -1 },
    { ...profile, captureOutputMs: NaN },
    { ...profile, id: "<bad>" },
  ]) {
    store.set("klang.sync.v1", JSON.stringify(value));
    expect(loadSync()).toEqual(NO_SYNC);
  }
});
