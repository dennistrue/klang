import { beforeEach, expect, it, vi } from "vitest";
import { midiToHz } from "../core/exercises";
import { VoiceDetector } from "../core/pitch";
import { CaptureQueue } from "../core/capture";
import { clearHistory, PYRAMID_HISTORY } from "../core/storage";
import { HOLD, makeRun, passage } from "./plan";
import {
  type Mark,
  markNote,
  readPyramids,
  result,
  savePyramid,
  series,
} from "./progress";

const run = makeRun(
  { pattern: "major", count: 2, start: "auto", guide: "piano", shift: 1 },
  { low: 43, high: 61 },
);
const frames = (midi: number) =>
  Array.from({ length: 45 }, (_, i) => ({
    time: i * 0.05 + 0.025,
    hz: midiToHz(midi),
  }));
const perfect = () => run.pyramids[0].notes.map((m) => markNote(m, frames(m)));
const store = new Map<string, string>();
beforeEach(() => {
  store.clear();
  vi.stubGlobal("localStorage", {
    setItem: (key: string, value: string) => store.set(key, value),
    getItem: (key: string) => store.get(key) ?? null,
    removeItem: (key: string) => store.delete(key),
  });
});

it("grades all ten holds individually, including two independent summit scores", () => {
  const notes = perfect();
  const full = result(run, notes, "", false);
  expect(full.score).toBe(100);
  notes[5] = markNote(50, []);
  expect(notes[4].score).toBe(100);
  expect(notes[5]).toMatchObject({ score: 0, coverage: 0, bias: null });
  expect(result(run, notes, "", false).score).toBe(90);
  expect(() => result(run, notes.slice(0, 9), "", false)).toThrow();
});
it("does not inflate coverage with rests, extra bins or repeated frames", () => {
  const half = frames(55).slice(0, 23);
  const mark = markNote(55, [
    ...half,
    ...half,
    ...frames(50).map((f) => ({ ...f, time: f.time + HOLD })),
  ]);
  expect(mark.coverage).toBe(51);
  expect(mark.score).toBe(51);
  expect(mark.cents).toBe(0);
  expect(markNote(55, frames(54.65))).toMatchObject({ bias: -35, cents: 35 });
  expect(markNote(55, frames(55.35)).score).toBeLessThan(80);
  expect(markNote(55, frames(67)).score).toBeLessThan(20);
});
it.each([44100, 48000])(
  "tracks the original key change with actual microphone bins at %i Hz",
  (rate) => {
    const { targets } = passage(run, false);
    const windows = targets.map((t) => ({
      startFrame: t.start * rate,
      duration: t.duration,
    }));
    const queue = new CaptureQueue(rate, windows);
    const detector = new VoiceDetector();
    let active = 0,
      measured = 0,
      data: { hz: number | null; time: number }[] = [];
    const samples = new Float32Array(128);
    const marks: Mark[] = [];
    for (let block = 0; block < rate * 63; block += samples.length) {
      for (let i = 0; i < samples.length; i++) {
        const time = (block + i) / rate;
        if (time >= (targets[active + 1]?.start ?? Infinity)) active++;
        const { midi, start } = targets[active];
        const hz = midiToHz(midi);
        const phase = 2 * Math.PI * hz * (time - start);
        samples[i] =
          time < start || time >= start + HOLD
            ? 0
            : 0.14 * Math.sin(phase) +
              0.055 * Math.sin(2 * phase) +
              0.027 * Math.sin(3 * phase);
      }
      queue.push(samples, block, (p) => {
        measured++;
        data.push({ time: p.time, hz: detector.detect(p.samples, rate) });
        if (p.done) {
          marks.push(markNote(targets[p.window!].midi, data));
          data = [];
        }
      });
    }
    expect(measured).toBe(20 * 45);
    expect(marks).toHaveLength(20);
    expect(Math.min(...marks.map((n) => n.score))).toBeGreaterThanOrEqual(95);
  },
  20000,
);
it("preserves exact keys and changing contours, audio calibration, guidance and monitoring as separate comparisons", () => {
  const row = result(run, perfect(), "", false);
  const same = result(run, perfect(), "", false);
  expect(series(row)).toBe(series(same));
  for (const change of [
    { sync: "new" },
    { monitoring: true },
    { guide: "solo" as const },
    { version: 1 },
    { notes: perfect().map((n) => ({ ...n, midi: n.midi + 1 })) },
  ]) {
    expect(series({ ...row, ...change })).not.toBe(series(row));
  }
  expect(savePyramid(row)).toBe("");
  expect(savePyramid(row)).toBe("");
  expect(readPyramids().rows).toEqual([row]);
  expect(savePyramid({ ...same, score: 61 })).toContain("not saved");
  expect(readPyramids().rows).toEqual([row]);
  clearHistory();
  expect(readPyramids().rows).toEqual([]);
});
it("protects unreadable history and tolerates blocked storage", () => {
  const row = result(run, perfect(), "", false);
  store.set(PYRAMID_HISTORY, "corrupt");
  expect(savePyramid(row)).toContain("Cannot read");
  expect(store.get(PYRAMID_HISTORY)).toBe("corrupt");
  store.clear();
  vi.spyOn(localStorage, "setItem").mockImplementation(() => {
    throw Error("quota");
  });
  expect(savePyramid(row)).toContain("Storage");
});
