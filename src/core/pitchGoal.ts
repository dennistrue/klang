import { centsBetween } from "./exercises";
import type { Target } from "./exercises";
import { FRAME_SECONDS, type PitchFrame } from "./scoring";

/** A first win is time on the actual note, independent of the full-take score.
 * The nearest semitone is the target. An exact tie belongs to neither note. */
export const MATCH_SECONDS = 1;
export const MATCH_CENTS = 50;
export function nearTarget(cents: number) {
  return Math.abs(cents) < MATCH_CENTS - 1e-8;
}

export function noteBins(t: Target, frames: PitchFrame[]) {
  const bins = new Map<number, number | null>();
  for (const f of frames) {
    if (
      !Number.isFinite(f.time) ||
      f.time + 1e-8 < t.start ||
      f.time >= t.start + t.duration - 1e-8
    )
      continue;
    const bin = Math.floor((f.time - t.start + 1e-8) / FRAME_SECONDS);
    if (!bins.has(bin))
      bins.set(
        bin,
        f.hz !== null && Number.isFinite(f.hz) && f.hz >= 65 && f.hz <= 1500
          ? centsBetween(f.hz, t.midi)
          : null,
      );
  }
  return bins;
}

export function matchedSeconds(bins: Map<number, number | null>) {
  let matches = 0;
  for (const cents of bins.values())
    if (cents !== null && nearTarget(cents)) matches++;
  return matches * FRAME_SECONDS;
}
