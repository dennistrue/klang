import { describe, it, expect } from "vitest";
import raw from "./silent-night.json";
import { pianoSample } from "../core/piano";
import { atTime, cyclePosition, pickup, sequence } from "./sequence";
import {
  catalogue,
  groupsOf,
  fitKey,
  lineRange,
  shiftBy,
  type Mix,
  type Song,
} from "./model";
import { resumeAt, audioOffset } from "./audio";
import { NO_SYNC } from "../core/sync";
import scots from "./auld-lang-syne.json";
import { readPackage, getSong } from "./catalogue";
import { readFileSync } from "node:fs";

const song: Song = { ...raw, id: "silent-night" };
const mix: Mix = {
  list: song.initial,
  key: 1,
  octave: false,
  guide: false,
  only: false,
  perLine: false,
  loop: false,
};
describe("Song transport", () => {
  it("keeps a half-bar phrase, a pickup and the full four-beat lead-in aligned", () => {
    const demo: Song = {
      ...song,
      bar: 4,
      bpm: 95,
      id: "forrest-gump",
      cellBeats: { head: 2 },
      lines: [
        { ...song.lines[0], cells: ["head", "bright"] },
        {
          ...song.lines[1],
          cells: ["home"],
          events: song.lines[1].events.map((e) => ({ ...e, t: e.t - 0.25 })),
        },
      ],
    };
    const p = sequence(demo, { ...mix, only: true });
    const beat = 60 / 95;
    expect(p.windows[0].begin).toBeCloseTo(pickup + 4 * beat);
    expect(p.windows[1].begin).toBeCloseTo(pickup + 9.75 * beat);
    expect(p.body).toBeCloseTo(14 * beat);
    expect(p.events.filter((e) => e.kind === "count").map((e) => e.at)).toEqual(
      [1, 2, 3],
    );
    expect(atTime(p, p.windows[1].begin).note?.order).toBe(1);
    const one = sequence(demo, { ...mix, list: [1], only: true });
    expect(one.windows[0].begin).toBeCloseTo(pickup + 3.75 * beat);
    expect(
      one.events.filter((e) => e.kind === "count").map((e) => e.at),
    ).toEqual([0.75, 1.75, 2.75]);
  });
  it("gives each chosen line one singing window, without the reference or breaths", () => {
    const plan = sequence(song, mix);
    expect(plan.windows).toHaveLength(2);
    expect(plan.phases.map((p) => p.sing)).toEqual([false, true]);
    expect(plan.windows[0].begin).toBeCloseTo(pickup + 12);
    for (const w of plan.windows) {
      expect(w.targets[0].start).toBe(0);
      expect(w.duration).toBeLessThan(4);
      for (const t of w.targets)
        expect(atTime(plan, w.begin + t.start + 0.01).note?.pitch).toBe(t.midi);
    }
    expect(
      plan.events.some(
        (e) => e.kind === "melody" && e.at >= plan.phases[1].start,
      ),
    ).toBe(false);
    expect(
      sequence(song, { ...mix, guide: true }).events.filter(
        (e) => e.kind === "melody",
      ),
    ).toHaveLength(28);
    expect(sequence(song, mix, true).windows).toHaveLength(0);
  });
  it("ignores old sine preferences and keeps the optional piano melody separate from the chords", () => {
    const saved = { ...mix, guide: true, sound: "sine" as const };
    const p = sequence(song, saved);
    const unguided = sequence(song, mix);
    expect(
      p.events.every((e) => ["chord", "count", "melody"].includes(e.kind)),
    ).toBe(true);
    expect(p.events.filter((e) => e.kind !== "melody")).toEqual(
      unguided.events.filter((e) => e.kind !== "melody"),
    );
    const start = p.phases[1].start;
    expect(
      p.events
        .filter((e) => e.kind === "melody" && e.at >= start)
        .map((e) => e.midi),
    ).toEqual(p.windows.flatMap((w) => w.targets.map((t) => t.midi)));
    const preview = sequence(song, saved, true);
    expect(preview.windows).toHaveLength(0);
    expect(preview.events.filter((e) => e.kind === "melody")).toHaveLength(14);
    expect(
      unguided.events.some((e) => e.kind === "chord" && e.at >= start),
    ).toBe(true);
  });
  it("handles every pair of lines, with repeated entries, key shifts and silent gaps", () => {
    for (const a of song.lines)
      for (const b of song.lines)
        for (const key of [0, 1, 2])
          for (const octave of [false, true]) {
            const plan = sequence(song, {
              ...mix,
              list: [a.id, b.id],
              key,
              octave,
              only: true,
            });
            expect(plan.phases.length).toBe(a.id + 1 === b.id ? 1 : 2);
            expect(plan.windows.map((w) => w.part.line.id)).toEqual([
              a.id,
              b.id,
            ]);
            expect(
              plan.windows[0].begin + plan.windows[0].duration,
            ).toBeLessThanOrEqual(plan.windows[1].begin + 0.00001);
            expect(
              plan.events.every(
                (e) => e.length > 0 && e.midi >= 33 && e.midi <= 85,
              ),
            ).toBe(true);
            for (const phase of plan.phases) {
              expect(
                atTime(plan, pickup + (phase.first - 1.6) * plan.beat).count,
              ).toBe(2);
              expect(
                atTime(plan, pickup + (phase.first - 0.3) * plan.beat).count,
              ).toBe(1);
            }
          }
  });
  it("restarts each line when selected, and wraps loops without a tail", () => {
    const plan = sequence(song, {
      ...mix,
      list: [0, 1, 1, 2],
      perLine: true,
      loop: true,
    });
    expect(plan.phases).toHaveLength(8);
    expect(plan.events.some((e) => e.at >= plan.body / plan.beat)).toBe(false);
    expect(
      cyclePosition(plan, plan.body * 100 + pickup + 0.7).position,
    ).toBeCloseTo(pickup + 0.7);
    expect(cyclePosition(plan, plan.body * 100 + pickup + 0.7).cycle).toBe(100);
  });
  it("gives a fresh lead-in after a paused line and never rewinds the score cursor", () => {
    const p = sequence(song, { ...mix, loop: true });
    const t = p.windows[1].begin,
      now = p.body + t + 0.8;
    expect(resumeAt(p, now, 3).time).toBeCloseTo(p.body + t - 2.05);
    expect(resumeAt(p, now, 3).next).toBe(3);
    expect(resumeAt(p, 1, 0).time).toBe(1);
  });
  it("applies the calibration only once, using the correct route", () => {
    const sync = {
      ...NO_SYNC,
      enabled: true,
      playbackMs: 80,
      captureOutputMs: 175,
      inputMs: 45,
    };
    const ctx = { baseLatency: 0.01, outputLatency: 0.1 };
    const delays = audioOffset(sequence(song, mix), ctx, sync);
    expect(delays.output).toBeCloseTo(0.175);
    expect(delays.input).toBeCloseTo(0.22);
    expect(
      audioOffset(sequence(song, mix, true), ctx, sync).output,
    ).toBeCloseTo(0.08);
    expect(audioOffset(sequence(song, mix), ctx, NO_SYNC).output).toBeCloseTo(
      0.11,
    );
  });
  it("matches a comfortable register where possible", () => {
    const best = fitKey(song, mix, { low: 52, high: 62 });
    expect(best.key).toBe(0);
    expect(lineRange(song, best.list, shiftBy(song, best))).toEqual({
      low: 52,
      high: 62,
    });
  });
});

describe("Offline song arrangements", () => {
  it("starts on each pickup, keeps piano count-ins on the beat and fits a new key to the chorus", () => {
    const auld: Song = { ...scots, id: "auld-lang-syne" };
    const chosen = fitKey(
      auld,
      { ...mix, list: auld.initial },
      { low: 55, high: 67 },
    );
    expect(chosen.key).toBe(2);
    const p = sequence(auld, { ...chosen, only: true });
    const clicks = p.events.filter((e) => e.kind === "count").map((c) => c.at);
    expect(clicks).toEqual([0, 1, 2]);
    expect(p.windows[0].begin).toBeCloseTo(pickup + (3 * 60) / 96);
    expect(p.windows[1].begin - p.windows[0].begin).toBeCloseTo((8 * 60) / 96);
    expect(p.windows[0].targets[0].midi).toBe(67);
    const full = auld.lines.map((l) => l.id);
    const nearest = fitKey(auld, { ...mix, list: full }, { low: 55, high: 67 });
    expect(nearest.key).toBe(2);
    expect(lineRange(auld, full, shiftBy(auld, nearest))).toEqual({
      low: 53,
      high: 67,
    });
  });
  it("provides local audio, complete words and non-overlapping note targets for both bundled songs in every key", async () => {
    for (const id of ["silent-night", "auld-lang-syne"] as const) {
      const file = await getSong(id);
      const song = file!.song;
      expect(song.lines).toHaveLength(catalogue[id].lines);
      expect(groupsOf(song)).toHaveLength(catalogue[id].sections);
      const ids = song.lines.map((l) => l.id);
      for (const key of [0, 1, 2])
        for (const octave of [false, true]) {
          const plan = sequence(song, {
            ...mix,
            key,
            octave,
            list: ids,
            guide: true,
          });
          const names = new Set(
            plan.events.map((e) => pianoSample(e.midi).file),
          );
          for (const name of names) {
            expect(
              readFileSync("public/audio/piano/" + name).length,
            ).toBeGreaterThan(800);
          }
          for (const [i, w] of plan.windows.entries()) {
            const { line } = w.part;
            expect(line.id).toBe(i);
            expect(line.words.join(" ")).toBe(line.title);
            expect(new Set(line.events.map((n) => n.w))).toEqual(
              new Set(line.words.map((_, j) => j)),
            );
            for (const [j, t] of w.targets.entries()) {
              expect(t.duration).toBeGreaterThan(0.1);
              if (j)
                expect(t.start + 1e-6).toBeGreaterThanOrEqual(
                  w.targets[j - 1].start + w.targets[j - 1].duration,
                );
              expect(atTime(plan, w.begin + t.start + 0.01).note?.pitch).toBe(
                t.midi,
              );
            }
            if (i)
              expect(w.begin + 1e-6).toBeGreaterThanOrEqual(
                plan.windows[i - 1].begin + plan.windows[i - 1].duration,
              );
          }
        }
    }
  });
  it("rejects unknown data before reading it as music or replacing a file", async () => {
    const invalid = new TextEncoder().encode(
      '{"format":"Pitch Story song 1","song":{"id":"no-surprises"}}',
    );
    await expect(readPackage(invalid.buffer)).rejects.toThrow(
      "original No-Surprises.pitchstory",
    );
  });
});
