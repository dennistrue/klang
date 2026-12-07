import { centsBetween, durationOf } from "./exercises";
import type { Exercise, Target } from "./exercises";
import { syncSuffix, NO_SYNC } from "./sync";
import type { AudioSync } from "./sync";
export const SCORING_VERSION = 2;
export const FRAME_SECONDS = 0.05;
export type PitchFrame = { time: number; hz: number | null };
export type Metrics = {
  score: number;
  accuracyCents: number | null;
  stabilityCents: number | null;
  onsetCents: number | null;
  coverage: number;
  accuracy: number;
  stability: number;
  onset: number;
};
const mean = (a: number[]) => a.reduce((s, n) => s + n, 0) / a.length;
const clamp = (n: number) => Math.max(0, Math.min(100, n));
const quality = (c: number | null, slope: number) =>
  c === null ? 0 : clamp(100 - c * slope);
export function comparisonKey(
  exercise: Exercise,
  targets: Target[],
  monitoring = false,
  sync: AudioSync = NO_SYNC,
) {
  return `v${SCORING_VERSION}:${exercise.id}:${targets.map((t) => `${t.midi}/${t.duration}`).join(",")}${monitoring ? ":monitor" : ""}${syncSuffix(sync)}`;
}
/** Fixed 50ms bins prevent frame rate or duplicated samples improving a score.
 * Missing bins remain silent. No octave folding; an octave error is a real error.
 * Accuracy/stability ignore a fixed acquisition window; coverage includes ALL time.
 * Attack measures first 250ms after detected onset within each scheduled note.
 */
export function scoreAttempt(
  exercise: Exercise,
  targets: Target[],
  frames: PitchFrame[],
): Metrics {
  const bins: (number | null)[] = Array.from(
    { length: Math.ceil(durationOf(targets) / FRAME_SECONDS) },
    () => null,
  );
  const seen = new Set<number>();
  for (const f of frames) {
    if (!Number.isFinite(f.time) || f.time < 0 || f.time >= durationOf(targets))
      continue;
    const i = Math.floor((f.time + 1e-8) / FRAME_SECONDS);
    if (seen.has(i)) continue;
    seen.add(i);
    if (f.hz !== null && Number.isFinite(f.hz) && f.hz >= 65 && f.hz <= 1500)
      bins[i] = f.hz;
  }
  const errors: number[] = [],
    variances: number[] = [],
    attacks: number[] = [];
  for (const t of targets) {
    const voiced: { time: number; cents: number }[] = [];
    bins.forEach((hz, i) => {
      const time = i * FRAME_SECONDS;
      if (
        hz !== null &&
        time + 1e-8 >= t.start &&
        time < t.start + t.duration - 1e-8
      )
        voiced.push({ time, cents: centsBetween(hz, t.midi) });
    });
    const steady = voiced
      .filter((v) => v.time + 1e-8 >= t.start + exercise.settle)
      .map((v) => v.cents);
    errors.push(...steady.map(Math.abs));
    if (steady.length) {
      const center = mean(steady);
      variances.push(...steady.map((c) => (c - center) ** 2));
    }
    if (voiced.length)
      attacks.push(
        ...voiced
          .filter((v) => v.time < voiced[0].time + 0.25 - 1e-8)
          .map((v) => Math.abs(v.cents)),
      );
  }
  const coverage = bins.filter((x) => x !== null).length / bins.length;
  const accuracyCents = errors.length ? mean(errors) : null;
  const stabilityCents = variances.length ? Math.sqrt(mean(variances)) : null;
  const onsetCents = attacks.length ? mean(attacks) : null;
  const accuracy = quality(accuracyCents, 1.25),
    stability = quality(stabilityCents, 2),
    onset = quality(onsetCents, 1.25);
  const score = Math.round(
    clamp(
      (accuracy * exercise.weights[0] +
        stability * exercise.weights[1] +
        onset * exercise.weights[2]) *
        coverage,
    ),
  );
  return {
    score,
    accuracyCents,
    stabilityCents,
    onsetCents,
    coverage,
    accuracy,
    stability,
    onset,
  };
}
