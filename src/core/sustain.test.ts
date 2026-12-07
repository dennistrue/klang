import { describe, expect, it } from "vitest";
import { sustainLoop } from "./sustain";
import { VoiceDetector } from "./pitch";
import { EXERCISES, makeTargets, midiToHz } from "./exercises";
import { comparisonKey } from "./scoring";
import { CaptureAccumulator } from "./capture";

describe("sustained sample reference", () => {
  it.each([36, 48, 61, 72, 84])(
    "preserves MIDI %s through loop boundaries without gaps",
    (midi) => {
      const rate = 48000,
        hz = midiToHz(midi);
      const source = Float32Array.from(
        { length: rate * 2 },
        (_, i) =>
          0.3 *
          Math.exp(-i / rate / 2) *
          (Math.sin((2 * Math.PI * hz * i) / rate) +
            0.3 * Math.sin((4 * Math.PI * hz * i) / rate)),
      );
      const [loop] = sustainLoop([source], rate, hz),
        detector = new VoiceDetector();
      expect(loop.length / rate).toBeGreaterThan(0.7);
      expect(loop.length / rate).toBeLessThan(0.9);
      // At and across the seam, not only in the middle of the recording.
      for (const offset of [0, loop.length - 2048, loop.length - 128]) {
        const window = Float32Array.from(
          { length: 4096 },
          (_, i) => loop[(offset + i) % loop.length],
        );
        const detected = detector.detect(window, rate);
        expect(detected).not.toBeNull();
        expect(Math.abs(1200 * Math.log2(detected! / hz))).toBeLessThan(3);
      }
      expect(Math.abs(loop[0] - loop.at(-1)!)).toBeLessThan(0.06);
    },
  );
  it("keeps continuous capture bounded in packet size and never completes on its own", () => {
    const capture = new CaptureAccumulator(48000, 0, Infinity);
    let packets = 0,
      largest = 0;
    for (let frame = 0; frame < 480000; frame += 128)
      capture.push(new Float32Array(128), frame, (packet) => {
        packets++;
        largest = Math.max(largest, packet.pcm.length);
        expect(packet.done).toBe(false);
      });
    expect(packets).toBe(200);
    expect(largest).toBe(2400);
  });
  it("preserves old comparison keys and separates medhør results", () => {
    const exercise = EXERCISES[0],
      targets = makeTargets(exercise, { low: 55, high: 67 });
    expect(comparisonKey(exercise, targets, false)).toBe("v2:match:61/3");
    expect(comparisonKey(exercise, targets, true)).toBe(
      "v2:match:61/3:monitor",
    );
  });
});
