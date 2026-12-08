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
      "We heard too little of your voice. Hold a clear, comfortable “ah” and try again.",
    );
  const quantile = (q: number) => pitches[Math.floor((pitches.length - 1) * q)];
  if (quantile(0.9) - quantile(0.1) > 0.7)
    throw new Error(
      "The pitch changed too much. Hold one steady note rather than sliding up or down.",
    );
  const median = quantile(0.5),
    midi = Math.round(median);
  if (midi < 36 || midi > 84)
    throw new Error(
      "This note is outside the app’s C2–C6 range. Try a comfortable note within that range.",
    );
  return {
    midi,
    cents: (median - midi) * 100,
    voicedSeconds: pitches.length * 0.05,
  };
}
export function rangeProblem(low: number, high: number): string {
  if (high <= low)
    return "Your high note must be above your low note. Measure again without straining your voice.";
  if (high - low < 7)
    return "The measured range is too narrow for all exercises. The app needs at least 7 semitones. Measure again or choose a comfortable range manually in Settings.";
  return "";
}
