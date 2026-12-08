import { isPracticeContext } from "./practice";
import type { PracticeContext } from "./practice";
import { DEFAULT_RANGE } from "./exercises";
import type { VoiceRange } from "./exercises";
import type { Metrics } from "./scoring";
import type { AudioSync } from "./sync";
import { isAudioSync } from "./sync";
import { isGameResult } from "./games";
import type { GameResult } from "./games";
export type Attempt = {
  id: string;
  date: string;
  exerciseId: string;
  key: string;
  notes: string;
  version: number;
  practice?: PracticeContext;
  monitoring?: boolean;
  visualFeedback?: "after";
  sync?: AudioSync;
  metrics: Metrics;
  game?: GameResult;
};
const HISTORY_KEY = "klang.history.v1",
  RANGE_KEY = "klang.range.v1";
export function loadHistory(): { attempts: Attempt[]; warning: string } {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    if (!raw) return { attempts: [], warning: "" };
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed) || !parsed.every(isAttempt)) throw new Error();
    return { attempts: parsed, warning: "" };
  } catch {
    return {
      attempts: [],
      warning:
        "History could not be read. Existing data will not be overwritten. Export your data in Settings before resetting history.",
    };
  }
}
function isAttempt(v: unknown): v is Attempt {
  if (!v || typeof v !== "object") return false;
  const a = v as Attempt;
  return (
    typeof a.id === "string" &&
    typeof a.exerciseId === "string" &&
    typeof a.key === "string" &&
    typeof a.notes === "string" &&
    (a.monitoring === undefined || typeof a.monitoring === "boolean") &&
    (a.visualFeedback === undefined || a.visualFeedback === "after") &&
    (a.sync === undefined || isAudioSync(a.sync)) &&
    (a.practice === undefined || isPracticeContext(a.practice)) &&
    (a.game === undefined || isGameResult(a.game)) &&
    Number.isInteger(a.version) &&
    typeof a.date === "string" &&
    Number.isFinite(Date.parse(a.date)) &&
    !!a.metrics &&
    ["score", "coverage", "accuracy", "stability", "onset"].every(
      (k) =>
        typeof a.metrics[k as keyof Metrics] === "number" &&
        Number.isFinite(a.metrics[k as keyof Metrics]),
    ) &&
    a.metrics.score >= 0 &&
    a.metrics.score <= 100 &&
    a.metrics.coverage >= 0 &&
    a.metrics.coverage <= 1 &&
    ["accuracyCents", "stabilityCents", "onsetCents"].every(
      (k) =>
        a.metrics[k as keyof Metrics] === null ||
        (typeof a.metrics[k as keyof Metrics] === "number" &&
          Number.isFinite(a.metrics[k as keyof Metrics]) &&
          a.metrics[k as keyof Metrics]! >= 0),
    )
  );
}
export function saveAttempt(attempt: Attempt): Attempt[] {
  if (!isAttempt(attempt))
    throw new Error(
      "The result could not be saved because its measurements are invalid. Your existing history is kept.",
    );
  const existing = loadHistory();
  if (existing.warning) throw new Error(existing.warning);
  const c = attempt.practice?.curriculum;
  if (
    existing.attempts.some(
      (a) =>
        a.id === attempt.id ||
        (c &&
          a.practice?.curriculum?.session === c.session &&
          a.practice.curriculum.task === c.task),
    )
  )
    return existing.attempts;
  const attempts = [...existing.attempts, attempt];
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(attempts));
  } catch {
    throw new Error(
      "The result could not be saved. Storage is full or blocked. Export your history in Settings.",
    );
  }
  return attempts;
}
export function loadRange(): VoiceRange {
  try {
    const r = JSON.parse(localStorage.getItem(RANGE_KEY) || "null");
    return r &&
      Number.isInteger(r.low) &&
      Number.isInteger(r.high) &&
      r.low >= 36 &&
      r.high <= 84 &&
      r.high - r.low >= 7
      ? r
      : DEFAULT_RANGE;
  } catch {
    return DEFAULT_RANGE;
  }
}
export function saveRange(range: VoiceRange) {
  localStorage.setItem(RANGE_KEY, JSON.stringify(range));
}
export function clearHistory() {
  localStorage.removeItem(HISTORY_KEY);
}
export function exportHistory() {
  const blob = new Blob([localStorage.getItem(HISTORY_KEY) || "[]"], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob),
    a = document.createElement("a");
  a.href = url;
  a.download = `pitch-story-history-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
