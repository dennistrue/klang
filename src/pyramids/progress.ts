import { EXERCISES } from "../core/exercises";
import { measureTake } from "../core/evidence";
import { SCORING_VERSION, type PitchFrame } from "../core/scoring";
import { PYRAMID_HISTORY } from "../core/storage";
import {
  HOLD,
  PATTERNS,
  STEPS,
  type Guide,
  type Pattern,
  type Run,
} from "./plan";

export type Mark = {
  midi: number;
  score: number;
  coverage: number;
  cents: number | null;
  bias: number | null;
  stability: number | null;
  onset: number | null;
};
export type Result = {
  id: string;
  date: string;
  version: number;
  pattern: Pattern;
  guide: Guide;
  sync: string;
  monitoring: boolean;
  notes: Mark[];
  score: number;
};

const exercise = EXERCISES.find((ex) => ex.id === "melody")!;
const round = (value: number | null) =>
  value === null ? null : Math.round(value * 10) / 10;
export function markNote(midi: number, frames: PitchFrame[]): Mark {
  const { metrics, notes } = measureTake(
    exercise,
    [{ midi, start: 0, duration: HOLD }],
    frames,
  );
  return {
    midi,
    score: metrics.score,
    coverage: Math.round(metrics.coverage * 100),
    cents: round(metrics.accuracyCents),
    bias: round(notes[0].signedCents),
    stability: round(metrics.stabilityCents),
    onset: round(metrics.onsetCents),
  };
}
export function average(values: number[]) {
  return Math.round(values.reduce((sum, v) => sum + v, 0) / values.length);
}
export function result(
  run: Run,
  notes: Mark[],
  sync: string,
  monitoring: boolean,
): Result {
  if (notes.length !== STEPS) throw Error("Incomplete pyramid");
  return {
    id: crypto.randomUUID(),
    date: new Date().toISOString(),
    version: SCORING_VERSION,
    pattern: run.options.pattern,
    guide: run.options.guide,
    sync,
    monitoring,
    notes,
    score: average(notes.map((n) => n.score)),
  };
}

// A different key or shuffled contour is a different exercise. Compare only
// the same notes, guidance, scoring version and audio conditions.
export function series(row: Result) {
  return [
    row.version,
    row.pattern,
    row.guide,
    row.sync,
    Number(row.monitoring),
    ...row.notes.map((n) => n.midi),
  ].join(":");
}

function valid(row: Result) {
  const percent = (n: number) => Number.isInteger(n) && n >= 0 && n <= 100;
  return (
    !!row &&
    typeof row.id === "string" &&
    row.id.length > 0 &&
    typeof row.date === "string" &&
    Number.isFinite(Date.parse(row.date)) &&
    Number.isInteger(row.version) &&
    row.version > 0 &&
    Object.hasOwn(PATTERNS, row.pattern) &&
    ["piano", "solo", "sine"].includes(row.guide) &&
    typeof row.sync === "string" &&
    typeof row.monitoring === "boolean" &&
    Array.isArray(row.notes) &&
    row.notes.length === STEPS &&
    row.notes.every(
      (n, i) =>
        !!n &&
        Number.isInteger(n.midi) &&
        n.midi >= 36 &&
        n.midi <= 84 &&
        n.midi === row.notes[STEPS - 1 - i]?.midi &&
        (i === 0 || i >= STEPS / 2 || n.midi > row.notes[i - 1].midi) &&
        percent(n.score) &&
        percent(n.coverage) &&
        (n.bias === null || Number.isFinite(n.bias)) &&
        [n.cents, n.stability, n.onset].every(
          (v) => v === null || (Number.isFinite(v) && v >= 0),
        ),
    ) &&
    row.score === average(row.notes.map((n) => n.score))
  );
}

export function readPyramids(): { rows: Result[]; warning: string } {
  try {
    const rows = JSON.parse(localStorage.getItem(PYRAMID_HISTORY) ?? "[]");
    if (!Array.isArray(rows) || !rows.every(valid)) throw Error();
    return { rows, warning: "" };
  } catch {
    return {
      rows: [],
      warning:
        "Cannot read pyramid progress. Your existing results will be kept. You can export them in Settings.",
    };
  }
}
export function savePyramid(row: Result) {
  const { rows, warning } = readPyramids();
  if (warning) return warning;
  if (!valid(row))
    return "This result could not be verified and was not saved.";
  if (rows.some((old) => old.id === row.id)) return "";
  try {
    localStorage.setItem(PYRAMID_HISTORY, JSON.stringify([...rows, row]));
    return "";
  } catch {
    return "Could not save your score. Storage is full or blocked.";
  }
}
