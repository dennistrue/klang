import type { LessonAids } from "./curriculum";
import { makeTargets, noteName } from "./exercises";
import type { Exercise, Target, VoiceRange } from "./exercises";
import { ROUND_LENGTH } from "./rounds";
import type { Attempt } from "./storage";
import { NO_SYNC, syncSuffix } from "./sync";

export type PracticeMode = "varied" | "fixed";
export type PracticeContext = {
  mode: PracticeMode;
  range: VoiceRange;
  generator: number;
  level?: { id: string; protocol: number; firstAttempt: boolean };
  curriculum?: {
    step: string;
    tier: number;
    version: number;
    session: string;
    task: string;
    source: "daily" | "path" | "free";
    protocol?: string;
    aids?: LessonAids;
  };
};
export const GENERATOR_VERSION = 1;
const MODE_KEY = "klang.practice-mode.v1";
export function loadPracticeMode(): PracticeMode {
  try {
    return localStorage.getItem(MODE_KEY) === "fixed" ? "fixed" : "varied";
  } catch {
    return "varied";
  }
}
export function savePracticeMode(mode: PracticeMode) {
  try {
    localStorage.setItem(MODE_KEY, mode);
  } catch {
    // The selection still works for the current visit.
  }
}
export function isPracticeContext(value: unknown): value is PracticeContext {
  if (!value || typeof value !== "object") return false;
  const p = value as PracticeContext;
  return (
    (p.mode === "fixed" || p.mode === "varied") &&
    Number.isInteger(p.generator) &&
    p.generator > 0 &&
    (p.curriculum === undefined ||
      (!!p.curriculum &&
        typeof p.curriculum.step === "string" &&
        typeof p.curriculum.session === "string" &&
        typeof p.curriculum.task === "string" &&
        (p.curriculum.protocol === undefined ||
          typeof p.curriculum.protocol === "string") &&
        (p.curriculum.aids === undefined ||
          (!!p.curriculum.aids &&
            ["none", "throughout"].includes(p.curriculum.aids.piano) &&
            ["full", "after"].includes(p.curriculum.aids.visual) &&
            typeof p.curriculum.aids.selfCheck === "boolean")) &&
        Number.isInteger(p.curriculum.tier) &&
        p.curriculum.tier > 0 &&
        Number.isInteger(p.curriculum.version) &&
        p.curriculum.version > 0 &&
        ["daily", "path", "free"].includes(p.curriculum.source))) &&
    (p.level === undefined ||
      (!!p.level &&
        typeof p.level.id === "string" &&
        Number.isInteger(p.level.protocol) &&
        p.level.protocol > 0 &&
        typeof p.level.firstAttempt === "boolean")) &&
    !!p.range &&
    Number.isInteger(p.range.low) &&
    Number.isInteger(p.range.high) &&
    p.range.low >= 36 &&
    p.range.high <= 84 &&
    p.range.high - p.range.low >= 7
  );
}
export const sequenceName = (targets: Target[]) =>
  targets.map((t) => noteName(t.midi)).join(" → ");

/** A trend across varied material is descriptive, not an identical-target test.
 * Separate generator, register, scoring, monitoring and calibration contexts.
 */
export function variedHistoryKey(a: Attempt): string | undefined {
  const p = a.practice;
  if (p?.mode !== "varied") return undefined;
  return `varied:g${p.generator}:${p.range.low}-${p.range.high}:v${a.version}:${a.exerciseId}${p.curriculum ? `:skill${p.curriculum.version}:${p.curriculum.step}` : ""}${a.monitoring ? ":monitor" : ""}${syncSuffix(a.sync || NO_SYNC)}${a.visualFeedback === "after" ? ":no-visual" : ""}`;
}

// Musical walks through a major/minor five-note scale, spanning at most a fifth.
// This creates contours instead of selecting from the five benchmark melodies.
function melodicPatterns(length: number): number[][] {
  const unique = new Map<string, number[]>();
  for (const scale of [
    [0, 2, 4, 5, 7],
    [0, 2, 3, 5, 7],
  ]) {
    function walk(path: number[]) {
      if (path.length === length) {
        const notes = path.map((i) => scale[i]);
        if (new Set(notes).size < 3) return;
        const min = Math.min(...notes),
          offsets = notes.map((n) => n - min);
        unique.set(offsets.join(","), offsets);
        return;
      }
      for (let i = 0; i < scale.length; i++) {
        const distance = Math.abs(i - path[path.length - 1]);
        if (!path.length || (distance >= 1 && distance <= 2))
          walk([...path, i]);
      }
    }
    walk([]);
  }
  return [...unique.values()];
}
const MELODIC = { three: melodicPatterns(3), melody: melodicPatterns(5) };
const contour = (notes: number[]) => {
  const directions = notes.slice(1).map((n, i) => Math.sign(n - notes[i]));
  return directions.every((d) => d > 0)
    ? "up"
    : directions.every((d) => d < 0)
      ? "down"
      : "turn";
};
type Candidate = { notes: number[]; category: string; name: string };

/** Finite sampling without replacement; even constant RNGs cannot loop forever.
 * Recent sequences are avoided where the requested register/category allows it.
 * Tempo and scoring stay fixed for each exercise type.
 */
export function makePracticeRound(
  exercise: Exercise,
  range: VoiceRange,
  recent: readonly string[] = [],
  random: () => number = Math.random,
): Target[][] {
  makeTargets(exercise, range); // Shared range validation.
  if (range.high - range.low < 7)
    throw new Error("Choose at least 7 semitones.");
  const type = exercise.pattern || exercise.id;
  const single = exercise.offsets.length === 1;
  const intervals = type === "small" ? [1, 2, 3] : [4, 5, 6, 7];
  const patterns = single
    ? [[0]]
    : exercise.offsets.length === 2
      ? intervals.flatMap((n) => [
          [0, n],
          [n, 0],
        ])
      : MELODIC[type as keyof typeof MELODIC];
  if (!patterns) throw new Error("This exercise has no note sequences.");
  const candidates: Candidate[] = [];
  for (const offsets of patterns) {
    for (
      let root = range.low;
      root <= range.high - Math.max(...offsets);
      root++
    ) {
      const notes = offsets.map((o) => root + o);
      candidates.push({
        notes,
        name: notes.map(noteName).join(" → "),
        category: contour(notes),
      });
    }
  }
  const pick = <T>(values: T[]): T =>
    values[
      Math.min(
        values.length - 1,
        Math.max(0, Math.floor(random() * values.length)),
      )
    ];
  const selected: Candidate[] = [];
  const recentSet = new Set(recent);
  // Alternate directions and vary interval size; include ascending, descending
  // and turning melodies. Single tones cover five bands of the chosen register.
  const sizes = [...intervals];
  for (let i = sizes.length - 1; i > 0; i--) {
    const j = Math.min(i, Math.max(0, Math.floor(random() * (i + 1))));
    [sizes[i], sizes[j]] = [sizes[j], sizes[i]];
  }
  const firstDirection = random() < 0.5 ? "up" : "down";
  for (let i = 0; i < ROUND_LENGTH; i++) {
    const available = candidates.filter((c) => !selected.includes(c));
    const direction =
      i % 2 === 0 ? firstDirection : firstDirection === "up" ? "down" : "up";
    const preferred = available.filter((c) =>
      single
        ? Math.min(
            4,
            Math.floor(
              ((c.notes[0] - range.low) * 5) / (range.high - range.low + 1),
            ),
          ) === i
        : exercise.offsets.length === 2
          ? c.category === direction &&
            Math.abs(c.notes[1] - c.notes[0]) === sizes[i % sizes.length]
          : i < 2
            ? c.category === direction
            : c.category === "turn",
    );
    const pool = preferred.length ? preferred : available;
    const fresh = pool.filter((c) => !recentSet.has(c.name));
    selected.push(pick(fresh.length ? fresh : pool));
  }
  // Mix the curriculum-balanced selection, so its order isn't learned either.
  for (let i = selected.length - 1; i > 0; i--) {
    const j = Math.min(i, Math.max(0, Math.floor(random() * (i + 1))));
    [selected[i], selected[j]] = [selected[j], selected[i]];
  }
  if (selected[0].name === recent.at(-1)) selected.push(selected.shift()!);
  return selected.map((c) =>
    c.notes.map((midi, i) => ({
      midi,
      start: i * exercise.seconds,
      duration: exercise.seconds,
    })),
  );
}
