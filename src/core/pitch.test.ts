import { describe, it, expect } from "vitest";
import { BUFFER_SIZE, VoiceDetector } from "./pitch";
import { midiToHz, centsBetween } from "./exercises";
const detector = new VoiceDetector();
function signal(
  hz: number,
  sr: number,
  amplitude = 0.25,
  harmonics = [1],
  noise = 0,
  phase = 0.3,
) {
  let seed = 42;
  return Float32Array.from({ length: BUFFER_SIZE }, (_, i) => {
    seed = (Math.imul(seed, 1664525) + 1013904223) | 0;
    return (
      amplitude *
        harmonics.reduce(
          (sum, a, h) =>
            sum + a * Math.sin((2 * Math.PI * hz * (h + 1) * i) / sr + phase),
          0,
        ) +
      noise * (seed / 2147483648)
    );
  });
}
describe("MPM pitch detection on synthetic audio", () => {
  for (const sr of [44100, 48000])
    for (const midi of [36, 40, 48, 55, 60, 61, 67, 69, 72, 79, 84])
      for (const harmonics of [[1], [0.5, 1, 0.4, 0.2]])
        it(`detects MIDI ${midi}, ${sr} Hz, ${harmonics.length} harmonics within 3 cents`, () => {
          const actual = detector.detect(
            signal(midiToHz(midi), sr, 0.2, harmonics),
            sr,
          );
          expect(actual).not.toBeNull();
          expect(Math.abs(centsBetween(actual!, midi))).toBeLessThan(3);
        });
  for (const cents of [-50, -15, 15, 50])
    it(`preserves ${cents} cent detuning`, () => {
      const actual = detector.detect(
        signal(440 * 2 ** (cents / 1200), 48000),
        48000,
      )!;
      expect(centsBetween(actual, 69)).toBeCloseTo(cents, 0);
    });
  it("detects a harmonic-rich voice with quiet background noise", () => {
    const hz = detector.detect(
      signal(220, 48000, 0.2, [1, 0.6, 0.3], 0.015),
      48000,
    );
    expect(hz).not.toBeNull();
    expect(Math.abs(centsBetween(hz!, 57))).toBeLessThan(3);
  });
  it("rejects silence", () =>
    expect(detector.detect(new Float32Array(BUFFER_SIZE), 48000)).toBeNull());
  it("rejects low-level room sound", () =>
    expect(detector.detect(signal(440, 48000, 0.002), 48000)).toBeNull());
  it("rejects unpitched noise", () =>
    expect(detector.detect(signal(440, 48000, 0, [1], 0.2), 48000)).toBeNull());
  it("rejects invalid and unsupported buffers", () => {
    expect(detector.detect(new Float32Array(2), 48000)).toBeNull();
    expect(detector.detect(signal(440, 48000), 0)).toBeNull();
    expect(
      detector.detect(new Float32Array(BUFFER_SIZE).fill(NaN), 48000),
    ).toBeNull();
  });
  it("rejects out-of-band audio", () => {
    expect(detector.detect(signal(50, 48000), 48000)).toBeNull();
    expect(detector.detect(signal(1800, 48000), 48000)).toBeNull();
  });
});
