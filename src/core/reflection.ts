import type { Metrics } from "./scoring";

export const PRECISION_BANDS = [
  "Very close",
  "Fairly close",
  "Far from the notes",
] as const;
/** A simple session-level reflection, separate from the singing score.
 * Do not interpret sparse detected audio as evidence of good intonation. */
export function measuredPrecision(metrics: Metrics[]) {
  if (
    !metrics.length ||
    metrics.some((m) => m.coverage < 0.9 || m.accuracyCents === null)
  )
    return null;
  const cents =
    metrics.reduce((sum, m) => sum + m.accuracyCents!, 0) / metrics.length;
  return { cents, band: cents <= 25 ? 0 : cents <= 75 ? 1 : 2 };
}
