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

export type RangeDirection = "anchor" | "low" | "high";
/** Observe a supported local endpoint, not accuracy against a reference.
 * Continuous glides are valid; isolated spikes, silence and octave flips are not. */
export function measureRangeMovement(
  frames: PitchFrame[],
  direction: RangeDirection,
  previous?: number,
): RangeReading & { pitch: number } {
  const bins = new Map<number, number>();
  const outside = new Set<number>();
  for (const f of frames) {
    if (
      !Number.isFinite(f.time) ||
      f.time < 0.4 ||
      f.time >= RANGE_CAPTURE_SECONDS ||
      !f.hz ||
      !Number.isFinite(f.hz) ||
      f.hz <= 0
    )
      continue;
    const midi = hzToMidi(f.hz);
    const bin = Math.floor((f.time + 1e-8) / 0.05);
    if (midi < 36 || midi > 84) {
      outside.add(bin);
      continue;
    }
    if (!bins.has(bin)) bins.set(bin, midi);
  }
  if (bins.size < 20 && outside.size >= 20)
    throw new Error(
      "We heard your voice outside the app’s C2–C6 range. Keep your current limit, or try a comfortable note inside that range.",
    );
  if (bins.size < 20)
    throw new Error(
      "We heard too little of your voice. Try again with a comfortable sound.",
    );
  const readings = [...bins].sort((a, b) => a[0] - b[0]);
  const runs: number[][] = [];
  let run: number[] = [];
  for (let i = 0; i < readings.length; i++) {
    const [bin, pitch] = readings[i];
    if (
      i &&
      (bin - readings[i - 1][0] > 2 ||
        Math.abs(pitch - readings[i - 1][1]) > 1.5)
    ) {
      runs.push(run);
      run = [];
    }
    run.push(pitch);
  }
  runs.push(run);
  const windows: number[] = [];
  for (const r of runs)
    for (let i = 0; i + 10 <= r.length; i++) {
      const slice = r.slice(i, i + 10).sort((a, b) => a - b);
      if (slice[9] - slice[0] <= 1.5) windows.push((slice[4] + slice[5]) / 2);
    }
  if (!windows.length)
    throw new Error(
      "The reading was unclear. Move gently and linger briefly at a comfortable point.",
    );
  windows.sort((a, b) => a - b);
  if (windows.at(-1)! - windows[0] > 6)
    throw new Error(
      "We heard a large jump. Try a smaller, connected movement so we can check the reading.",
    );
  const pitch =
    direction === "low"
      ? windows[0]
      : direction === "high"
        ? windows.at(-1)!
        : windows[Math.floor(windows.length / 2)];
  if (previous !== undefined) {
    if (Math.abs(pitch - previous) > 3)
      throw new Error(
        "That was a larger step than this check needs. Try a small movement from your last comfortable note.",
      );
    if (
      (direction === "low" && pitch > previous - 0.15) ||
      (direction === "high" && pitch < previous + 0.15)
    )
      throw new Error(
        `We have not caught a ${direction === "low" ? "lower" : "higher"} note yet. Try again, or keep your current limit.`,
      );
  }
  const midi = Math.round(pitch);
  return {
    pitch,
    midi,
    cents: (pitch - midi) * 100,
    voicedSeconds: bins.size * 0.05,
  };
}
