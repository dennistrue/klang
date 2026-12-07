import { isPracticeContext } from "./practice";
import type { PracticeContext } from "./practice";
import { DEFAULT_RANGE } from "./exercises";
import type { VoiceRange } from "./exercises";
import type { Metrics } from "./scoring";
import type { AudioSync } from "./sync";
import { isAudioSync } from "./sync";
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
        "Historikken kunne ikke læses. Eksisterende data overskrives ikke. Eksportér dine data i Indstillinger, før du nulstiller historikken.",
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
      "Resultatet kunne ikke gemmes, fordi måledata er ugyldige. Din eksisterende historik er bevaret.",
    );
  const existing = loadHistory();
  if (existing.warning) throw new Error(existing.warning);
  const attempts = [...existing.attempts, attempt];
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(attempts));
  } catch {
    throw new Error(
      "Resultatet kunne ikke gemmes. Lageret er fuldt eller blokeret. Eksportér historikken i Indstillinger.",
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
  a.download = `sonra-historik-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
