import { describe, expect, it, vi, afterEach } from "vitest";
import { midiToHz } from "../core/exercises";
import type { PitchFrame } from "../core/scoring";
import { NO_SYNC } from "../core/sync";
import {
  SONG_HISTORY,
  scoreLine,
  describeSetup,
  outcome,
  sameSeries,
  readScores,
  saveScore,
  sectionAttempts,
  type SongAttempt,
} from "./progress";
import type { Mix, Song } from "./model";
import { sequence } from "./sequence";
import raw from "./silent-night.json";
const song: Song = { ...raw, id: "silent-night" };
const mix: Mix = {
  list: song.lines.map((l) => l.id),
  key: 1,
  octave: false,
  guide: false,
  only: false,
  perLine: false,
  loop: false,
};
const plan = sequence(song, mix);
const targets = [
  { midi: 60, start: 0, duration: 0.5 },
  { midi: 62, start: 1, duration: 1.5 },
];
const frames = (
  midi: (t: number) => number | null,
  seconds = 2,
): PitchFrame[] =>
  Array.from({ length: Math.ceil(seconds * 20 - 1e-8) }, (_, i) => {
    const time = (i * 0.05 + Math.min(seconds, (i + 1) * 0.05)) / 2;
    const m = midi(time);
    return { time, hz: m === null ? null : midiToHz(m) };
  });
const performance = (diff = 0) =>
  frames((t) => (t < 0.5 ? 60 : 62) + diff, 2.5);
const first = plan.windows.map(
  (win, i) =>
    outcome(
      song,
      mix,
      NO_SYNC,
      win,
      "pass1",
      frames((t) => {
        const target = win.targets.find(
          (n) => t >= n.start && t < n.start + n.duration,
        );
        return target?.midi ?? null;
      }, win.duration),
    ).result!,
);
describe("The same score every time", () => {
  it("ignores rests and excludes unvoiced syllables from pitch error but not coverage", () => {
    expect(scoreLine(targets, performance())).toEqual({
      score: 100,
      accuracyCents: 0,
      stabilityCents: 0,
      onsetCents: 0,
      coverage: 100,
      inTune: 100,
    });
    expect(
      scoreLine(
        targets,
        frames((t) => (t >= 1 ? 62 : null), 2.5),
      ),
    ).toMatchObject({ score: 50, coverage: 75, accuracyCents: 0, inTune: 75 });
  });
  it("penalises mistuning, octave errors, late attacks and unsteady voices", () => {
    const value = (cents: number) =>
      scoreLine(targets, performance(cents / 100))!;
    expect(value(12).score).toBeGreaterThan(value(41).score);
    expect(value(-41).score).toEqual(value(41).score);
    expect(value(50).inTune).toBe(0);
    expect(value(100).score).toBe(0);
    expect(value(1200).score).toBe(0);
    expect(
      scoreLine(
        targets,
        frames((t) => (t < 0.5 ? 60 : 62) + (t % 0.1 < 0.05 ? -0.3 : 0.3), 2.5),
      )!.stabilityCents,
    ).toBeGreaterThan(28);
    expect(
      scoreLine(
        targets,
        frames((t) => (t < 0.1 ? null : t < 0.5 ? 60 : 62), 2.5),
      )!.score,
    ).toBeLessThan(100);
  });
  it("keeps pitch at the start of each note separate from settled pitch", () => {
    const withScoops = frames(
      (t) => (t < 0.5 ? 60 : 62) + (t < 0.1 || (t >= 1 && t < 1.1) ? -0.7 : 0),
      2.5,
    );
    const measured = scoreLine(targets, withScoops)!;
    expect(measured.accuracyCents).toBe(0);
    expect(measured.onsetCents).toBe(28);
    expect(measured.score).toBeLessThan(100);
  });
  it("never counts silence, noise fragments, duplicates or invalid input as new practice", () => {
    expect(scoreLine(targets, [])).toBeNull();
    expect(
      scoreLine(
        targets,
        frames(() => null, 2.5),
      ),
    ).toBeNull();
    expect(
      scoreLine(
        targets,
        frames((t) => (t < 0.1 ? 60 : null), 2.5),
      ),
    ).toBeNull();
    const bad = [
      { time: NaN, hz: 220 },
      { time: -1, hz: 440 },
      { time: 999, hz: 345 },
      { time: 0, hz: Infinity },
      { time: 1, hz: 0 },
    ];
    expect(scoreLine(targets, bad)).toBeNull();
    const voice = performance(1);
    expect(scoreLine(targets, [...voice, ...performance()])).toEqual(
      scoreLine(targets, voice),
    );
  });
  it("handles short notes and all six singing lines", () => {
    expect(first.map((r) => r.score)).toEqual([100, 100, 100, 100, 100, 100]);
    expect(first.every((r) => r.coverage === 100)).toBe(true);
    expect(
      scoreLine(
        [{ midi: 60, start: 0, duration: 0.16667 }],
        frames(() => 60, 0.16),
      )?.score,
    ).toBe(100);
  });
  it("keeps conditions and the actual line identity separate", () => {
    const base = first[0];
    for (const option of [
      { guide: true },
      { key: 2 },
      { sync: "test" },
      { octave: true },
      { version: 85 },
      { only: true },
      { chart: 1 },
      { perLine: true },
      { line: 1 },
      { song: "no-surprises" as const },
    ]) {
      expect(sameSeries(base, { ...base, ...option })).toBe(false);
    }
    expect(sameSeries(base, { ...base, order: 4, take: "another" })).toBe(true);
    expect(
      sameSeries(
        { ...base, guide: true },
        { ...base, guide: true, sound: "sine" },
      ),
    ).toBe(false);
    expect(sameSeries(base, { ...base, sound: "sine" })).toBe(true);
  });
  it("preserves old attempts as their own series and identifies the piano arrangement", () => {
    const piano = first[0],
      band = { ...piano, chart: 1 };
    expect(piano.chart).toBe(2);
    expect(piano.sound).toBe("piano");
    expect(sameSeries(piano, band)).toBe(false);
    expect(describeSetup(song, piano)).toContain("Piano chords");
    expect(describeSetup(song, band)).toContain("Band only");
    expect(
      describeSetup(song, { ...band, guide: true, sound: "sine" }),
    ).toContain("Band + sine guide");
  });
  it("counts full sections once, including repeats, never combining partial or reordered takes", () => {
    const get = (r: SongAttempt[]) => sectionAttempts(song, r);
    expect(get(first.slice(0, 5))).toEqual([]);
    expect(
      get([...first.slice(0, 5), { ...first[5], take: "second" }]),
    ).toEqual([]);
    expect(get([...first.slice(0, 5), { ...first[5], guide: true }])).toEqual(
      [],
    );
    expect(
      get(
        first.map((r, i) => ({ ...r, order: i === 0 ? 1 : i === 1 ? 0 : i })),
      ),
    ).toEqual([]);
    expect(get([...first, ...first])).toHaveLength(1);
    const more = first.map((r) => ({ ...r, order: r.order + 6, score: 42 }));
    expect(get([...first, ...more]).map((r) => r.score)).toEqual([100, 42]);
  });
});
describe("Local song progress", () => {
  afterEach(() => vi.unstubAllGlobals());
  it("preserves independent repeats and never overwrites unreadable data", () => {
    const store = new Map<string, string>([["klang.history.v1", "original"]]);
    vi.stubGlobal("localStorage", {
      getItem: (k: string) => store.get(k),
      setItem: (k: string, value: string) => store.set(k, value),
    });
    saveScore(first[0]);
    saveScore(first[0]);
    saveScore({ ...first[0], order: 1 });
    expect(readScores().rows).toHaveLength(2);
    store.set(SONG_HISTORY, "broken");
    expect(() => saveScore(first[1])).toThrow("Could not read");
    expect(store.get(SONG_HISTORY)).toBe("broken");
    expect(store.get("klang.history.v1")).toBe("original");
  });
  it("reports a blocked write, never claiming the result was saved", () => {
    vi.stubGlobal("localStorage", {
      getItem: () => null,
      setItem: () => {
        throw Error("quota");
      },
    });
    expect(() => saveScore(first[0])).toThrow("storage is full or blocked");
  });
});
