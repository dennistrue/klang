import type { SupportSound } from "./audioSettings";
import { durationOf } from "./exercises";
import type { Target } from "./exercises";
export const SESSION_LEAD = 2;
export const PREPARE_SECONDS = 1.5;
export const REST_SECONDS = 2;
export type SessionCue = {
  targets: Target[];
  accompanied?: boolean;
  sound?: SupportSound;
  restAfter?: number;
  referenceTargets?: Target[];
  prepareSeconds?: number;
  between?: Target[];
  backing?: Target[];
  sustainBacking?: boolean;
  responseSeconds?: number;
};
export type SessionWindow = {
  index: number;
  reference: number;
  referenceEnd: number;
  sing: number;
  end: number;
  next: number;
  duration: number;
};
export type SessionPosition = {
  index: number;
  phase: "ready" | "reference" | "prepare" | "singing" | "rest" | "finished";
  time: number;
  elapsed: number;
  total: number;
};
/** Times are heard/visual times. Output and input compensation are applied
 * separately at the audio boundary; capture never includes a reference. */
export function sessionTimeline(cues: SessionCue[]): SessionWindow[] {
  let time = SESSION_LEAD;
  return cues.map((cue, index) => {
    const duration = cue.responseSeconds ?? durationOf(cue.targets);
    if (!Number.isFinite(duration) || duration <= 0)
      throw new Error("Invalid exercise.");
    const reference = time,
      referenceEnd =
        reference + durationOf(cue.referenceTargets ?? cue.targets),
      sing = referenceEnd + (cue.prepareSeconds ?? PREPARE_SECONDS);
    const end = sing + duration;
    time =
      end + (index === cues.length - 1 ? 0 : (cue.restAfter ?? REST_SECONDS));
    return { index, reference, referenceEnd, sing, end, next: time, duration };
  });
}
export function sessionPosition(
  windows: SessionWindow[],
  elapsed: number,
): SessionPosition {
  const total = windows.at(-1)?.next || 0;
  const w = windows.find((w) => elapsed < w.next) || windows.at(-1);
  if (!w) return { index: 0, phase: "finished", time: 0, elapsed: 0, total: 0 };
  const phase =
    elapsed >= total
      ? "finished"
      : elapsed < w.reference
        ? "ready"
        : elapsed < w.referenceEnd
          ? "reference"
          : elapsed < w.sing
            ? "prepare"
            : elapsed < w.end
              ? "singing"
              : "rest";
  return {
    index: w.index,
    phase,
    time:
      elapsed -
      (phase === "reference" || phase === "ready" ? w.reference : w.sing),
    elapsed: Math.max(0, Math.min(total, elapsed)),
    total,
  };
}
