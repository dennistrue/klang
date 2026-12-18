import { centsBetween, type Target } from "../core/exercises";
import { FRAME_SECONDS, type PitchFrame } from "../core/scoring";
import { nearTarget } from "../core/pitchGoal";
import type { SupportSound as Sound } from "../core/audioSettings";
import type { AudioSync } from "../core/sync";
import {
  groupsOf,
  catalogue,
  isSong,
  type Song,
  type SongId,
  type Mix,
} from "./model";
import type { Window } from "./sequence";

export const SONG_SCORE_VERSION = 1;
export const SONG_HISTORY = "pitch-story.songs.history.v1";
export type SongMetrics = {
  score: number;
  accuracyCents: number;
  stabilityCents: number;
  onsetCents: number;
  coverage: number;
  inTune: number;
};
const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
const quality = (error: number, slope: number) =>
  Math.max(0, 100 - slope * error);
const round = (v: number) => Math.round(v * 10) / 10;

// One measurement per 50 ms audio bin. Each sung note gets equal weight,
// so a long sustained ending cannot mask a missed run of shorter notes.
export function scoreLine(
  targets: Target[],
  frames: PitchFrame[],
): SongMetrics | null {
  if (!targets.length) return null;
  const bins = new Map<number, number | null>();
  const end = targets.at(-1)!.start + targets.at(-1)!.duration;
  for (const f of frames) {
    if (!Number.isFinite(f.time) || f.time < 0 || f.time >= end) continue;
    const i = Math.floor((f.time + 1e-8) / FRAME_SECONDS);
    if (bins.has(i)) continue;
    bins.set(
      i,
      f.hz !== null && Number.isFinite(f.hz) && f.hz >= 65 && f.hz <= 1500
        ? f.hz
        : null,
    );
  }
  const notes = targets.map(() => ({
    count: 0,
    voiced: [] as { time: number; cents: number }[],
  }));
  let hits = 0,
    voiced = 0,
    total = 0;
  for (let bin = 0; bin * FRAME_SECONDS < end - 1e-8; bin++) {
    const time =
      (bin * FRAME_SECONDS + Math.min(end, (bin + 1) * FRAME_SECONDS)) / 2;
    const j = targets.findIndex(
      (t) => time + 1e-8 >= t.start && time < t.start + t.duration - 1e-8,
    );
    if (j === -1) continue; // A rest, never part of coverage.
    total++;
    notes[j].count++;
    const hz = bins.get(bin);
    if (!hz) continue;
    const cents = centsBetween(hz, targets[j].midi);
    voiced++;
    if (nearTarget(cents)) hits++;
    notes[j].voiced.push({ time: time - targets[j].start, cents });
  }
  // A few accidental frames or silence are not a zero-point attempt.
  if (!total || voiced < Math.max(3, Math.ceil(total * 0.1))) return null;
  const scores: number[] = [],
    errors: number[] = [],
    spread: number[] = [],
    attacks: number[] = [];
  for (const [j, n] of notes.entries()) {
    if (!n.count) continue;
    if (!n.voiced.length) {
      scores.push(0);
      continue;
    }
    const settle = Math.min(0.1, targets[j].duration / 4);
    const steady = n.voiced.filter((v) => v.time >= settle);
    const offsets = (steady.length ? steady : n.voiced).map((v) => v.cents);
    const center = mean(offsets),
      accuracy = mean(offsets.map(Math.abs));
    const variation = mean(offsets.map((v) => Math.abs(v - center)));
    const attack = mean(
      n.voiced
        .filter((v) => v.time < n.voiced[0].time + 0.25)
        .map((v) => Math.abs(v.cents)),
    );
    errors.push(accuracy);
    spread.push(variation);
    attacks.push(attack);
    const pitch = quality(accuracy, 1.25),
      stability = quality(variation, 2),
      onset = quality(attack, 1.25);
    // As in the melody lesson, a steady wrong note earns no pitch credit.
    // Cap stability by pitch quality to prevent points for an octave error.
    scores.push(
      ((0.7 * pitch + 0.15 * Math.min(pitch, stability) + 0.15 * onset) *
        n.voiced.length) /
        n.count,
    );
  }
  return {
    score: Math.round(mean(scores)),
    accuracyCents: round(mean(errors)),
    stabilityCents: round(mean(spread)),
    onsetCents: round(mean(attacks)),
    coverage: Math.round((100 * voiced) / total),
    inTune: Math.round((100 * hits) / total),
  };
}

export type Conditions = {
  version: number;
  chart: number;
  key: number;
  octave: boolean;
  guide: boolean;
  sound: Sound;
  only: boolean;
  perLine: boolean;
  sync: string;
};
export type SongAttempt = Conditions &
  SongMetrics & {
    song: SongId;
    line: number;
    order: number;
    take: string;
    date: string;
  };
export type Outcome = {
  part: Window["part"];
  result: SongAttempt | null;
  take: string;
  before?: SongAttempt;
};
export function conditions(song: Song, mix: Mix, sync: AudioSync): Conditions {
  return {
    version: SONG_SCORE_VERSION,
    chart: song.version,
    key: mix.key,
    octave: mix.octave,
    guide: mix.guide,
    sound: "piano",
    only: mix.only,
    perLine: mix.perLine,
    sync: sync.enabled ? sync.id : "",
  };
}
export function configKey(c: Conditions) {
  return [
    c.version,
    c.chart,
    c.key,
    +c.octave,
    c.guide ? c.sound : "off",
    +c.only,
    +c.perLine,
    c.sync,
  ].join("/");
}
export function sameSeries(a: SongAttempt, b: SongAttempt) {
  return (
    a.song === b.song && a.line === b.line && configKey(a) === configKey(b)
  );
}
export function describeSetup(song: Song, c: Conditions) {
  return [
    song.keys[c.key].title + (c.octave ? " ↑8" : ""),
    c.chart === 1
      ? c.guide
        ? c.sound === "sine"
          ? "Band + sine guide"
          : "Band + piano guide"
        : "Band only"
      : c.guide
        ? "Piano + melody"
        : "Piano chords",
    c.only ? "Sing only" : "Listen & sing",
    c.perLine ? "Line by line" : "Joined",
  ].join(" · ");
}
export function outcome(
  song: Song,
  mix: Mix,
  sync: AudioSync,
  win: Window,
  take: string,
  frames: PitchFrame[],
): Outcome {
  const metrics = scoreLine(win.targets, frames);
  const part = win.part;
  return {
    part,
    take,
    result: metrics
      ? {
          ...conditions(song, mix, sync),
          ...metrics,
          song: song.id,
          line: part.line.id,
          order: part.order,
          take,
          date: new Date().toISOString(),
        }
      : null,
  };
}
export function averageMetrics(rows: SongMetrics[]): SongMetrics {
  const avg = (key: keyof SongMetrics) => mean(rows.map((r) => r[key]));
  return {
    score: Math.round(avg("score")),
    coverage: Math.round(avg("coverage")),
    inTune: Math.round(avg("inTune")),
    accuracyCents: round(avg("accuracyCents")),
    stabilityCents: round(avg("stabilityCents")),
    onsetCents: round(avg("onsetCents")),
  };
}
export type SectionAttempt = SongAttempt & {
  section: string;
  lastOrder: number;
};
// Aggregate only contiguous, complete sections in the same take and loop cycle.
// Repeated choruses, missing lines and reordered selections must remain distinct.
export function sectionAttempts(
  song: Song,
  rows: SongAttempt[],
): SectionAttempt[] {
  const first = new Map(
    groupsOf(song).map((group) => [group.lines[0].id, group]),
  );
  const byOrder = new Map<string, SongAttempt>();
  for (const r of rows)
    if (r.song === song.id) byOrder.set(r.take + ":" + r.order, r);
  const complete: SectionAttempt[] = [];
  for (const r of byOrder.values()) {
    const section = first.get(r.line);
    if (!section) continue;
    const parts: SongAttempt[] = [];
    for (const [i, l] of section.lines.entries()) {
      const part = byOrder.get(r.take + ":" + (r.order + i));
      if (!part || part.line !== l.id || configKey(r) !== configKey(part))
        break;
      parts.push(part);
    }
    if (parts.length === section.lines.length) {
      const last = parts.at(-1)!;
      complete.push({
        ...r,
        ...averageMetrics(parts),
        section: section.name,
        date: last.date,
        lastOrder: last.order,
      });
    }
  }
  return complete;
}
export function validAttempt(row: unknown): row is SongAttempt {
  if (!row || typeof row !== "object") return false;
  const a = row as SongAttempt;
  return (
    isSong(a.song) &&
    Number.isInteger(a.line) &&
    a.line >= 0 &&
    a.line < catalogue[a.song].lines &&
    Number.isInteger(a.order) &&
    a.order >= 0 &&
    a.order < 256 &&
    typeof a.take === "string" &&
    a.take.length > 0 &&
    typeof a.sync === "string" &&
    /^[\w-]{0,80}$/.test(a.sync) &&
    Number.isInteger(a.version) &&
    a.version > 0 &&
    Number.isInteger(a.chart) &&
    a.chart > 0 &&
    Number.isInteger(a.key) &&
    a.key >= 0 &&
    a.key < 3 &&
    [a.guide, a.octave, a.only, a.perLine].every(
      (v) => typeof v === "boolean",
    ) &&
    (a.sound === "piano" || a.sound === "sine") &&
    typeof a.date === "string" &&
    Number.isFinite(Date.parse(a.date)) &&
    [a.score, a.coverage, a.inTune].every(
      (n) => Number.isInteger(n) && n >= 0 && n <= 100,
    ) &&
    a.inTune <= a.coverage &&
    a.coverage > 0 &&
    [a.accuracyCents, a.stabilityCents, a.onsetCents].every(
      (n) => Number.isFinite(n) && n >= 0,
    )
  );
}
export function readScores(): { rows: SongAttempt[]; warning: string } {
  try {
    const data: unknown = JSON.parse(
      localStorage.getItem(SONG_HISTORY) ?? "[]",
    );
    if (Array.isArray(data) && data.every(validAttempt))
      return { rows: data, warning: "" };
  } catch {
    /* Leave any unreadable records intact. */
  }
  return {
    rows: [],
    warning:
      "Could not read your song scores. Existing history is untouched. Check storage or export your history in Settings.",
  };
}
export function saveScore(result: SongAttempt) {
  const { rows, warning } = readScores();
  if (warning) throw Error(warning);
  if (!validAttempt(result))
    throw Error("This measurement could not be saved.");
  if (
    rows.some(
      (a) =>
        a.take === result.take &&
        a.song === result.song &&
        a.order === result.order,
    )
  )
    return rows;
  rows.push(result);
  try {
    localStorage.setItem(SONG_HISTORY, JSON.stringify(rows));
    return rows;
  } catch {
    throw Error(
      "Your score is shown but storage is full or blocked. Export your history in Settings.",
    );
  }
}
