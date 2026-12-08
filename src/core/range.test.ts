import { describe, expect, it } from "vitest";
import { midiToHz } from "./exercises";
import { measureRangeTone, rangeProblem } from "./range";
import type { PitchFrame } from "./scoring";

const frames = (pitch: (i: number) => number | null): PitchFrame[] =>
  Array.from({ length: 80 }, (_, i) => {
    const midi = pitch(i);
    return {
      time: i * 0.05 + 0.001,
      hz: midi === null ? null : midiToHz(midi),
    };
  });
describe("comfortable range measurement", () => {
  it.each([36, 48, 55, 67, 72, 84])(
    "recognizes a stable MIDI %s with small vibrato",
    (midi) => {
      const result = measureRangeTone(frames((i) => midi + 0.15 * Math.sin(i)));
      expect(result.midi).toBe(midi);
      expect(Math.abs(result.cents)).toBeLessThan(5);
      expect(result.voicedSeconds).toBeCloseTo(3.6);
    },
  );
  it("ignores onset and isolated octave errors, then rounds the median pitch", () => {
    const result = measureRangeTone(
      frames((i) => (i < 8 ? 40 : i === 20 || i === 40 ? 72 : 60.2)),
    );
    expect(result.midi).toBe(60);
    expect(result.cents).toBeCloseTo(20);
  });
  it("requires a second of distinct detected voice, not repeated frames", () => {
    expect(() => measureRangeTone(frames(() => null))).toThrow(/too little/);
    const short = frames((i) => (i >= 10 && i < 29 ? 60 : null));
    expect(() => measureRangeTone(short)).toThrow(/too little/);
    expect(() => measureRangeTone([...short, ...short, ...short])).toThrow(
      /too little/,
    );
    expect(
      measureRangeTone(frames((i) => (i >= 10 && i < 30 ? 60 : null))).midi,
    ).toBe(60);
  });
  it("rejects glides and competing pitches instead of inventing an endpoint", () => {
    expect(() => measureRangeTone(frames((i) => 55 + i / 20))).toThrow(
      /changed/,
    );
    expect(() => measureRangeTone(frames((i) => (i % 2 ? 55 : 67)))).toThrow(
      /changed/,
    );
  });
  it("rejects out-of-range and nonfinite input", () => {
    for (const midi of [35, 85])
      expect(() => measureRangeTone(frames(() => midi))).toThrow(/C2–C6/);
    const invalid = [NaN, Infinity, -1, 0].flatMap((hz) =>
      frames(() => 60).map((f) => ({ ...f, hz })),
    );
    expect(() => measureRangeTone(invalid)).toThrow(/too little/);
    expect(() =>
      measureRangeTone(
        [NaN, -1, 4, Infinity].flatMap((time) =>
          frames(() => 60).map((f) => ({ ...f, time })),
        ),
      ),
    ).toThrow(/too little/);
  });
  it("does not widen a narrow or reversed measured register", () => {
    expect(rangeProblem(55, 62)).toBe("");
    expect(rangeProblem(55, 61)).toContain("too narrow");
    expect(rangeProblem(55, 55)).toContain("above your low");
    expect(rangeProblem(60, 55)).toContain("above your low");
  });
});
