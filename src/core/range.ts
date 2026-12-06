import { hzToMidi } from "./exercises";
import type { PitchFrame } from "./scoring";
export const RANGE_CAPTURE_SECONDS = 4;
export type RangeReading = {
  midi: number;
  cents: number;
  voicedSeconds: number;
};
/** Ignore the initial onset; demand at least one second of confident, stable voice.
 * Duplicate frames do not count as additional evidence. Quantiles reject outliers.
 */
export function measureRangeTone(frames: PitchFrame[]): RangeReading {
  const bins = new Map<number, number>();
  for (const f of frames) {
    if (
      !Number.isFinite(f.time) ||
      f.time < 0.4 ||
      f.time >= RANGE_CAPTURE_SECONDS ||
      f.hz === null ||
      !Number.isFinite(f.hz) ||
      f.hz <= 0
    )
      continue;
    const bin = Math.floor(f.time / 0.05);
    if (!bins.has(bin)) bins.set(bin, hzToMidi(f.hz));
  }
  const pitches = [...bins.values()].sort((a, b) => a - b);
  if (pitches.length < 20)
    throw new Error(
      "Vi hørte for lidt af din stemme. Hold en tydelig, behagelig “ah”, og prøv igen.",
    );
  const quantile = (q: number) => pitches[Math.floor((pitches.length - 1) * q)];
  if (quantile(0.9) - quantile(0.1) > 0.7)
    throw new Error(
      "Tonen skiftede for meget. Hold én rolig tone i stedet for at glide op eller ned.",
    );
  const median = quantile(0.5),
    midi = Math.round(median);
  if (midi < 36 || midi > 84)
    throw new Error(
      "Tonen ligger uden for appens område C2–C6. Prøv en behagelig tone inden for området.",
    );
  return {
    midi,
    cents: (median - midi) * 100,
    voicedSeconds: pitches.length * 0.05,
  };
}
export function rangeProblem(low: number, high: number): string {
  if (high <= low)
    return "Den lyse tone skal ligge over den dybe. Mål dine toner igen uden at presse stemmen.";
  if (high - low < 7)
    return "Det målte register er for smalt til alle øvelser. Appen skal bruge mindst 7 halvtoner. Mål igen, eller vælg et behageligt register manuelt i Indstillinger.";
  return "";
}
