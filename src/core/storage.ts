import { SONG_HISTORY } from "../songs/progress";
import { isPracticeContext } from "./practice";
import type { PracticeContext } from "./practice";
import { loadVoiceSettings, saveManualRange } from "./voiceRange";
import type { VoiceRange } from "./exercises";
import type { Metrics } from "./scoring";
import type { AudioSync } from "./sync";
import { isAudioSync } from "./sync";
import { validEvidence } from "./evidence";
import type { Evidence } from "./evidence";
import { validGameTrial } from "./games";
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
  evidence?: Evidence;
};
const HISTORY_KEY = "klang.history.v1";
export const PYRAMID_HISTORY = "pitch-story.pyramids.v1";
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
    (a.evidence === undefined ||
      (validEvidence(a.evidence) &&
        a.evidence.scoring.version === a.version &&
        a.evidence.targets.every(
          (t) =>
            t.midi >= (a.practice?.range.low ?? 36) &&
            t.midi <= (a.practice?.range.high ?? 84),
        ) &&
        (!a.game ||
          a.game.measurementVersion !== 2 ||
          (!!a.evidence.firstTake &&
            !!a.evidence.firstAudio &&
            a.evidence.firstTake.metrics.score === a.game.firstScore &&
            a.evidence.take.metrics.score === a.game.correctedScore)) &&
        (a.evidence.challenge === undefined
          ? !a.game
          : !!a.game &&
            a.game.format === a.evidence.challenge.format &&
            a.game.signature === a.evidence.challenge.signature &&
            validGameTrial(
              { targets: a.evidence.targets, game: a.evidence.challenge },
              a.practice?.range || { low: 36, high: 84 },
              a.evidence.challenge.format,
              a.evidence.challenge.tier,
            )))) &&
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
  const { low, high } = loadVoiceSettings();
  return { low, high };
}
export function saveRange(range: VoiceRange) {
  saveManualRange(range);
}
export function clearHistory() {
  localStorage.removeItem(HISTORY_KEY);
  localStorage.removeItem(SONG_HISTORY);
  localStorage.removeItem(PYRAMID_HISTORY);
}
export function exportHistory() {
  const practice = localStorage.getItem(HISTORY_KEY) ?? "[]";
  const songs = localStorage.getItem(SONG_HISTORY);
  const pyramids = localStorage.getItem(PYRAMID_HISTORY);
  // Preserve the original array format for users with lesson history only.
  // Recovery exports retain even unreadable records, without touching storage.
  const read = (raw: string) => {
    try {
      return JSON.parse(raw);
    } catch {
      return { unreadable: raw };
    }
  };
  const exportData =
    songs === null && pyramids === null
      ? practice
      : JSON.stringify({
          format: "pitch-story-history-v2",
          lessons: read(practice),
          songs: read(songs ?? "[]"),
          ...(pyramids === null ? {} : { pyramids: read(pyramids) }),
        });
  const blob = new Blob([exportData], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob),
    a = document.createElement("a");
  a.href = url;
  a.download = `pitch-story-history-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
