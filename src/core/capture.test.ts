import { describe, expect, it } from "vitest";
import { CaptureAccumulator } from "./capture";
import type { CapturePacket } from "./capture";
import { VoiceDetector } from "./pitch";
import { EXERCISES, makeTargets, midiToHz } from "./exercises";
import { scoreAttempt } from "./scoring";
import { encodeWav } from "./recording";
import { peakGain } from "./audioSettings";

describe("sample-clock capture", () => {
  it.each([44100, 48000])(
    "preserves every bin and sample, including the end, at %s Hz",
    (rate) => {
      const start = 7777,
        duration = 3.6,
        end = start + Math.round(rate * duration),
        packets: CapturePacket[] = [];
      const capture = new CaptureAccumulator(rate, start, duration);
      for (let frame = 0; frame < end + 1024; frame += 128) {
        capture.push(
          Float32Array.from({ length: 128 }, (_, i) => (frame + i) / 1e6),
          frame,
          (p) => packets.push(p),
        );
      }
      expect(packets).toHaveLength(72);
      expect(packets.filter((p) => p.done)).toHaveLength(1);
      expect(packets.at(-1)!.done).toBe(true);
      const pcm = packets.flatMap((p) => Array.from(p.pcm));
      expect(pcm).toHaveLength(Math.round(duration * rate));
      expect(pcm[0]).toBeCloseTo(start / 1e6, 6);
      expect(pcm.at(-1)).toBeCloseTo((end - 1) / 1e6, 6);
      for (let i = 1; i < pcm.length; i++)
        if (pcm[i] <= pcm[i - 1]) throw new Error("Lost or reordered sample");
      packets.forEach((p, i) => {
        expect(p.time).toBeCloseTo(i * 0.05 + 0.025, 8);
        const last = start + Math.round((i + 1) * rate * 0.05) - 1;
        expect(p.samples[0]).toBeCloseTo((last - 4095) / 1e6, 6);
        expect(p.samples.at(-1)).toBeCloseTo(last / 1e6, 6);
      });
    },
  );
  it("retains a partial final bin rather than truncating the recording", () => {
    const capture = new CaptureAccumulator(48000, 0, 0.123),
      packets: CapturePacket[] = [];
    for (let frame = 0; frame < 6400; frame += 128)
      capture.push(new Float32Array(128), frame, (p) => packets.push(p));
    expect(packets.map((p) => p.pcm.length)).toEqual([2400, 2400, 1104]);
    expect(packets.at(-1)!.done).toBe(true);
  });
  it("scores queued audio identically when UI delivery is delayed", () => {
    const exercise = EXERCISES[1],
      targets = makeTargets(exercise, { low: 55, high: 67 });
    const rate = 48000,
      start = rate * 3,
      capture = new CaptureAccumulator(rate, start, 5),
      packets: CapturePacket[] = [];
    for (let frame = 0; frame < rate * 8 + 128; frame += 128)
      capture.push(
        Float32Array.from(
          { length: 128 },
          (_, i) =>
            0.2 * Math.sin((2 * Math.PI * midiToHz(61) * (frame + i)) / rate),
        ),
        frame,
        (p) => packets.push(p),
      );
    // Analyze only after the whole audio stream has arrived: no wall clock involved.
    const detector = new VoiceDetector();
    const frames = packets.map((p) => ({
      time: p.time,
      hz: detector.detect(p.samples, rate),
    }));
    const result = scoreAttempt(exercise, targets, frames);
    expect(frames).toHaveLength(100);
    expect(result.coverage).toBe(1);
    expect(result.score).toBe(100);
  });
  it.each(["small", "three", "melody"])(
    "keeps every note through the end of a %s sequence",
    (id) => {
      const exercise = EXERCISES.find((e) => e.id === id)!,
        targets = makeTargets(exercise, { low: 55, high: 67 });
      const rate = 48000,
        start = rate * 3,
        duration = exercise.seconds * targets.length;
      const capture = new CaptureAccumulator(rate, start, duration),
        detector = new VoiceDetector();
      const frames: { time: number; hz: number | null }[] = [];
      for (let frame = 0; frame < start + duration * rate + 128; frame += 128) {
        capture.push(
          Float32Array.from({ length: 128 }, (_, i) => {
            const time = (frame + i - start) / rate;
            const target =
              targets[
                Math.min(
                  targets.length - 1,
                  Math.max(0, Math.floor(time / exercise.seconds)),
                )
              ];
            const phase = 2 * Math.PI * midiToHz(target.midi) * time;
            return (
              0.15 *
              (Math.sin(phase) +
                0.4 * Math.sin(2 * phase) +
                0.2 * Math.sin(3 * phase))
            );
          }),
          frame,
          (p) =>
            frames.push({ time: p.time, hz: detector.detect(p.samples, rate) }),
        );
      }
      expect(frames).toHaveLength(Math.round(duration / 0.05));
      const result = scoreAttempt(exercise, targets, frames);
      expect(result.coverage).toBeGreaterThan(0.9);
      expect(result.score).toBeGreaterThan(90);
      for (const target of targets) {
        const end = frames.filter(
          (f) =>
            f.time >= target.start + target.duration - 0.3 &&
            f.time < target.start + target.duration,
        );
        expect(end).toHaveLength(6);
        for (const f of end) {
          expect(f.hz).not.toBeNull();
          expect(
            Math.abs(1200 * Math.log2(f.hz! / midiToHz(target.midi))),
          ).toBeLessThan(3);
        }
      }
    },
  );
  it("retains genuine silence as missing voice instead of filling the gap", () => {
    const rate = 48000,
      start = rate,
      capture = new CaptureAccumulator(rate, start, 3),
      detector = new VoiceDetector();
    const frames: { time: number; hz: number | null }[] = [];
    for (let frame = 0; frame < rate * 4 + 128; frame += 128)
      capture.push(
        Float32Array.from({ length: 128 }, (_, i) => {
          const time = (frame + i - start) / rate;
          return time > 1 && time < 2
            ? 0
            : 0.2 * Math.sin(2 * Math.PI * midiToHz(61) * time);
        }),
        frame,
        (p) =>
          frames.push({ time: p.time, hz: detector.detect(p.samples, rate) }),
      );
    expect(
      frames
        .filter((f) => f.time > 1.2 && f.time < 1.9)
        .every((f) => f.hz === null),
    ).toBe(true);
    expect(frames.at(-1)!.hz).not.toBeNull();
    const result = scoreAttempt(
      EXERCISES[0],
      makeTargets(EXERCISES[0], { low: 55, high: 67 }),
      frames,
    );
    expect(result.coverage).toBeLessThan(0.75);
    expect(result.score).toBeLessThan(75);
  });
});
describe("local replay audio", () => {
  it("writes a standard mono WAV of exactly the captured duration", async () => {
    const blob = encodeWav(
      [new Float32Array([0, 0.5, -0.5]), new Float32Array([2, -2, NaN])],
      48000,
    );
    const data = new DataView(await blob.arrayBuffer());
    expect(blob.type).toBe("audio/wav");
    expect(blob.size).toBe(56);
    expect(new TextDecoder().decode(new Uint8Array(data.buffer, 0, 4))).toBe(
      "RIFF",
    );
    expect(data.getUint32(24, true)).toBe(48000);
    expect(data.getUint32(40, true)).toBe(12);
    expect(
      Array.from({ length: 6 }, (_, i) => data.getInt16(44 + i * 2, true)),
    ).toEqual([0, 16384, -16384, 32767, -32768, 0]);
  });
  it("boosts quiet samples without clipping and honors the volume control", () => {
    const buffer = {
      numberOfChannels: 2,
      getChannelData: (n: number) =>
        new Float32Array(n ? [0.1, -0.2] : [0, 0.25]),
    };
    expect(peakGain(buffer, 1)).toBeCloseTo(3.6);
    expect(peakGain(buffer, 0.5)).toBeCloseTo(1.8);
    expect(
      peakGain(
        {
          numberOfChannels: 1,
          getChannelData: () => new Float32Array(10),
        },
        1,
      ),
    ).toBe(0);
  });
});
