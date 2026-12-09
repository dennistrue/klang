import { useState } from "react";
import type { Attempt } from "../core/storage";
import {
  loadVoiceSettings,
  rangeSuggestion,
  snoozeRangeSuggestion,
} from "../core/voiceRange";
export function RangeSuggestion({ history }: { history: Attempt[] }) {
  const [dismissed, setDismissed] = useState(false);
  const [error, setError] = useState("");
  const kind = rangeSuggestion(loadVoiceSettings(), history);
  if (!kind || dismissed) return null;
  return (
    <aside className="range-suggestion" aria-label="Optional range check">
      <h2>
        {kind === "test"
          ? "Time to revisit your range?"
          : "A little more room?"}
      </h2>
      <p>
        {kind === "test"
          ? "Your voice can feel different over time. Take a fresh comfort test when it suits you."
          : `You have had a few practice days. Try one small step ${kind === "low" ? "lower" : "higher"} and tell us whether it feels comfortable.`}
      </p>
      <div>
        <a href={kind === "test" ? "#registertest" : `#registertest/${kind}`}>
          {kind === "test" ? "Retest my range" : "Try a small range check"}
        </a>
        <button
          className="text-button"
          onClick={() => {
            try {
              snoozeRangeSuggestion();
              setDismissed(true);
            } catch {
              setError("Could not save your reminder preference. Try again.");
            }
          }}
        >
          Remind me next week
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
    </aside>
  );
}
