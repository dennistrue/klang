import { describe, it, expect } from "vitest";
import { seeded } from "../core/learning.test-helper";
import {
  position,
  BAR,
  BEAT,
  HOLD,
  STEPS,
  PATTERNS,
  firstRoot,
  inKey,
  keySummary,
  makeRun,
  minSpan,
  passage,
  rootLimits,
  type Options,
  type Pattern,
} from "./plan";

const original: Options = {
  pattern: "major",
  count: 2,
  start: "auto",
  shift: 1,
  guide: "piano",
};
const range = { low: 43, high: 61 };
const scale = [43, 45, 47, 48, 50, 50, 48, 47, 45, 43];
describe("Pyramid score", () => {
  it("recreates both 80 bpm exercises, including both attacks at each summit", () => {
    for (const count of [2, 12] as const) {
      const run = makeRun({ ...original, count }, range);
      const music = passage(run, false);
      expect(run.pyramids.map((p) => p.root)).toEqual(
        Array.from({ length: count }, (_, i) => 43 + i),
      );
      expect(music.targets).toHaveLength(count * 10);
      expect(music.duration + 0.3).toBeCloseTo(count === 2 ? 63.6 : 363.6);
      expect(music.piano).toEqual(music.targets);
      expect(music.sine).toHaveLength(0);
      expect(music.chords.slice(0, 3).map((t) => t.midi)).toEqual([55, 59, 62]);
      expect(music.chords).toHaveLength(3 * count);
      expect(music.releases[0]).toBe(2.25);
      for (let i = 0; i < count * 10; i++) {
        const note = music.targets[i];
        expect(note).toEqual({
          midi: scale[i % 10] + Math.floor(i / 10),
          start: 3 + i * 3,
          duration: 2.25,
        });
        expect(music.releases[i + 1]).toBe(note.start + 2.25);
        if (i % 10 === 9 && i < count * 10 - 1) {
          const nextChord = music.chords.slice(
            ((i + 1) / 10) * 3,
            ((i + 1) / 10) * 3 + 3,
          );
          expect(nextChord.map((t) => t.midi)).toEqual(
            [13, 17, 20].map((n) => n + note.midi),
          );
          expect(nextChord.every((t) => t.start === note.start + 1.5)).toBe(
            true,
          );
        }
      }
      expect(music.targets.at(-1)?.midi).toBe(count === 2 ? 44 : 54);
    }
  });
  it("leaves beat 4 silent for the singer and changes the displayed beat exactly on the audio grid", () => {
    const music = passage(makeRun(original, range), false);
    const track = { music, from: 0, preview: false, inputMs: 0 };
    expect(position(track, -0.3).beat).toBe(-1);
    expect(position(track, 0).beat).toBe(0);
    expect(position(track, 2.999).intro).toBe(true);
    for (let i = 0; i < 20; i++)
      for (let b = 0; b < 4; b++) {
        const p = position(track, (i + 1) * BAR + b * BEAT);
        expect([p.intro, p.index, p.beat, p.release]).toEqual([
          false,
          i,
          b,
          b === 3,
        ]);
      }
    expect(position(track, music.duration)).toMatchObject({
      index: 19,
      release: true,
      beat: 3,
    });
    expect(position(track, 17.4).current.midi).toBe(50);
    expect(position(track, 17.4).release).toBe(true);
    expect(position(track, 18)).toMatchObject({
      index: 5,
      release: false,
      current: { midi: 50 },
    });
  });
  it("spells the scale in the two end keys and the first flat key", () => {
    const run = makeRun({ ...original, count: 12 }, range);
    const names = (index: number) => {
      const { notes, root } = run.pyramids[index];
      return notes.slice(0, 5).map((n) => inKey(n, root, "major"));
    };
    expect(names(0)).toEqual(["G2", "A2", "B2", "C3", "D3"]);
    expect(names(1)).toEqual(["A♭2", "B♭2", "C3", "D♭3", "E♭3"]);
    expect(names(11)).toEqual(["F♯3", "G♯3", "A♯3", "B3", "C♯4"]);
  });
  it("re-enters a paused pyramid on the first unfinished note, also on the second summit", () => {
    const run = makeRun(original, range);
    for (let from = 1; from < 20; from++) {
      const music = passage(run, false, from);
      const p = position({ music, from, preview: false, inputMs: 0 }, BAR);
      expect(p.absolute).toBe(from);
      expect(p.current).toMatchObject({
        midi: scale[from % 10] + Math.floor(from / 10),
        start: 3,
      });
      expect(music.targets).toHaveLength(20 - from);
      expect(music.chords.length).toBe(from < 10 ? 6 : 3);
      if (from < 10) expect(music.chords[3].start).toBe((10 - from) * 3 + 1.5);
    }
  });
  it("keeps all solo cues wholly inside rests, previewing the same notes as the scored run", () => {
    const run = makeRun({ ...original, guide: "solo" }, range);
    const solo = passage(run, false);
    expect(solo.piano.map((t) => t.midi)).toEqual(
      solo.targets.map((t) => t.midi),
    );
    expect(solo.chords).toHaveLength(3);
    for (const cue of [...solo.chords, ...solo.piano]) {
      expect(
        solo.targets.some(
          (t) =>
            t.start < cue.start + cue.duration && t.start + HOLD > cue.start,
        ),
      ).toBe(false);
    }
    expect(passage(run, true).piano).toEqual(solo.targets);
    const sine = passage(makeRun({ ...original, guide: "sine" }, range), false);
    expect(sine.sine).toEqual(solo.targets);
    expect(sine.piano).toHaveLength(0);
  });
  it("keeps all 12 rounds on narrower ranges with real changes of direction", () => {
    const transposed = makeRun(
      { ...original, count: 12 },
      { low: 55, high: 67 },
    );
    expect(transposed.pyramids.map((p) => p.root)).toEqual([
      55, 56, 57, 58, 59, 60, 59, 58, 57, 56, 55, 56,
    ]);
    expect(keySummary(transposed)).toContain("Turns at C4");
    expect(
      makeRun(original, { low: 55, high: 67 }).pyramids.map((p) => p.root),
    ).toEqual([55, 56]);
    expect(firstRoot(original, { low: 36, high: 46 })).toBe(43);
    expect(() => makeRun(original, { low: 50, high: 56 })).toThrow();
  });
  it("changes intervals within and between pyramids while reversing the same four jumps", () => {
    const run = makeRun(
      { ...original, count: 12, pattern: "mixed", shift: "mixed" },
      range,
      seeded(),
    );
    const contours = new Set<string>(),
      jumps = new Set<number>();
    for (const [i, p] of run.pyramids.entries()) {
      contours.add(p.steps.join());
      expect(new Set(p.steps).size).toBeGreaterThan(1);
      expect(p.steps).toEqual(
        p.notes.slice(1, 5).map((midi, k) => midi - p.notes[k]),
      );
      if (i) {
        expect(p.steps).not.toEqual(run.pyramids[i - 1].steps);
        jumps.add(Math.abs(p.root - run.pyramids[i - 1].root));
      }
    }
    expect(contours.size).toBeGreaterThan(6);
    expect(jumps.size).toBeGreaterThan(1);
    expect(passage(run, true).targets).toEqual(passage(run, false).targets);
  });
  it("redraws the first shape on shuffle, even with only five semitones of room", () => {
    const narrow = { low: 46, high: 51 };
    const run = makeRun({ ...original, pattern: "mixed" }, narrow, () => 0);
    const next = makeRun(run.options, narrow, () => 0, run);
    expect(next.pyramids[0].steps).not.toEqual(run.pyramids[0].steps);
    expect(next.pyramids[0].notes).toHaveLength(10);
  });
  it("never flattens or clips a contour, even at C2, C6 or a manually chosen edge", () => {
    const rng = seeded();
    let trials = 0;
    for (const pattern of Object.keys(PATTERNS) as Pattern[])
      for (let width = minSpan(pattern); width <= 48; width++) {
        const low = 36 + Math.floor(rng() * (49 - width));
        const range = { low, high: low + width };
        const limits = rootLimits(pattern, range);
        for (const shift of [1, 2, "mixed"] as const) {
          if (shift === 2 && limits.high - low < 2) continue;
          for (const start of [
            "auto",
            low,
            limits.high,
            Math.floor((low + limits.high) / 2),
          ] as const) {
            const run = makeRun(
              { pattern, count: 12, shift, start, guide: "piano" },
              range,
              rng,
            );
            for (const [i, p] of run.pyramids.entries()) {
              if (
                p.notes.length !== STEPS ||
                p.notes.some(
                  (n, k) => n < low || n > range.high || n !== p.notes[9 - k],
                ) ||
                p.notes
                  .slice(1, 5)
                  .some(
                    (n, k) => n - p.notes[k] !== p.steps[k] || p.steps[k] <= 0,
                  )
              )
                throw Error(
                  JSON.stringify({ range, pattern, p, shift, start }),
                );
              if (
                i &&
                limits.high > low &&
                shift !== "mixed" &&
                Math.abs(run.pyramids[i - 1].root - p.root) !== shift
              )
                throw Error("The requested key change was lost.");
              trials++;
            }
          }
        }
      }
    expect(trials).toBeGreaterThan(40000);
  });
});
