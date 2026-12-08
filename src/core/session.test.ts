import { describe, it, expect } from "vitest";
import { sessionTimeline, sessionPosition } from "./session";
import { CaptureQueue, type CapturePacket } from "./capture";
describe("continuous audio windows", () => {
  it("keeps reference, preparation, singing and rest in separate exact intervals", () => {
    const w = sessionTimeline([
      { targets: [{ midi: 60, start: 0, duration: 3 }] },
      { targets: [{ midi: 62, start: 0, duration: 5 }], restAfter: 6 },
    ]);
    expect(w).toEqual([
      { index: 0, reference: 2, referenceEnd: 5, sing: 6.5, end: 9.5, next: 11.5, duration: 3 },
      { index: 1, reference: 11.5, referenceEnd: 16.5, sing: 18, end: 23, next: 23, duration: 5 },
    ]);
    for (const [t, p] of [
      [0, "ready"],
      [2, "reference"],
      [5, "prepare"],
      [6.5, "singing"],
      [9.5, "rest"],
      [11.5, "reference"],
      [23, "finished"],
    ] as const)
      expect(sessionPosition(w, t).phase).toBe(p);
    expect(sessionPosition(w, 6).time).toBe(-0.5);
  });
  for (const rate of [44100, 48000])
    it(`records all samples, including final partial quantum, without reference or rest at ${rate}Hz`, () => {
      const windows = [
        { startFrame: Math.ceil(0.157 * rate), duration: 0.123 },
        { startFrame: Math.ceil(0.49 * rate), duration: 0.31 },
        { startFrame: Math.ceil(1.13 * rate), duration: 0.6 },
      ];
      const queue = new CaptureQueue(rate, windows),
        packets: CapturePacket[] = [];
      for (let offset = 0; offset < rate * 2; offset += 128) {
        const input = Float32Array.from({ length: 128 }, (_, i) => offset + i);
        queue.push(input, offset, (p) => packets.push(p));
      }
      for (let i = 0; i < windows.length; i++) {
        const p = packets.filter((p) => p.window === i),
          pcm = p.flatMap((p) => Array.from(p.pcm));
        expect(p.filter((p) => p.done)).toHaveLength(1);
        expect(pcm.length).toBe(Math.round(windows[i].duration * rate));
        expect(pcm[0]).toBe(windows[i].startFrame);
        expect(pcm.at(-1)).toBe(windows[i].startFrame + pcm.length - 1);
        expect(new Set(p.map((p) => p.time)).size).toBe(p.length);
      }
    });
});
