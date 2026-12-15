import {
  isFirstMatch,
  medalRule,
  qualifyingAttempt,
  stepById,
} from "./curriculum";
import { targetAt, centsBetween } from "./exercises";
import type { Target } from "./exercises";
import type { PitchFrame } from "./scoring";
import type { Attempt } from "./storage";
import {
  MATCH_SECONDS,
  matchedSeconds,
  noteBins,
  nearTarget,
} from "./pitchGoal";

// For visual guidance only. Keep the unfiltered 50 ms measurements for scoring.
export function livePitch(
  targets: Target[],
  frames: PitchFrame[],
  time: number,
  inputDelayMs: number,
) {
  const last = frames.at(-1);
  if (
    !last?.hz ||
    !Number.isFinite(last.hz) ||
    last.time > time + 1e-8 ||
    time - last.time > 0.18 + inputDelayMs / 1000
  )
    return null;
  const target = targetAt(targets, last.time);
  if (!target) return null;
  const values = frames
    .slice(-3)
    .filter((f) => f.hz && f.time >= target.start && f.time >= last.time - 0.11)
    .map((f) => centsBetween(f.hz!, target.midi))
    .sort((a, b) => a - b);
  return values[Math.floor(values.length / 2)] ?? null;
}

export function matchProgress(target: Target, frames: PitchFrame[]) {
  return Math.min(1, matchedSeconds(noteBins(target, frames)) / MATCH_SECONDS);
}

export function direction(cents: number, tolerance = 20) {
  if (Math.abs(cents) <= tolerance) return "Hold it there";
  return cents < 0
    ? Math.abs(cents) >= 100
      ? "Sing higher"
      : "A little higher"
    : Math.abs(cents) >= 100
      ? "Sing lower"
      : "A little lower";
}

export function liveInstruction(cents: number | null, starter: boolean) {
  if (cents === null) return "Sing now";
  if (starter && nearTarget(cents)) return "Hold it there";
  return direction(cents);
}

export function timeOnTarget(attempt: Attempt) {
  return attempt.evidence?.take.notes[0]?.matchedSeconds;
}

export function durationLabel(seconds: number) {
  // Do not display "1s" for the 0.95s near miss.
  return Number(seconds.toFixed(2)).toString() + "s";
}

export function turnFeedback(a: Attempt) {
  const s = stepById(a.practice!.curriculum!.step)!;
  const m = a.metrics;
  const notes = a.evidence?.take.notes ?? [];
  const first = isFirstMatch(s);
  const time = timeOnTarget(a);
  const hit = qualifyingAttempt(s, a);
  const rule = medalRule(s);
  if (m.coverage === 0)
    return {
      title: "No pitch detected",
      detail: "Sing a clear “ah” close to your phone.",
      hit,
    };
  if (hit && first && time !== undefined)
    return {
      title: "Note matched!",
      detail: `${durationLabel(time)} on target`,
      hit,
    };
  if (hit)
    return {
      title: m.score >= 90 ? "Beautifully in tune" : "That counts!",
      detail: `${m.score}/100 · ${Math.round(m.accuracyCents!)} cents off on average`,
      hit,
    };
  if (first && time !== undefined && time >= 0.4)
    return {
      title: "Almost there",
      detail: `${durationLabel(time)} on target · Aim for 1 second`,
      hit,
    };
  if (m.coverage < 0.3)
    return {
      title: "Keep singing",
      detail: "Hold a clear “ah” as the bar passes.",
      hit,
    };
  if (notes.length > 1) {
    const missed = notes.findIndex((n) => n.metrics.coverage < 0.5);
    if (missed >= 0)
      return {
        title: `Give note ${missed + 1} more time`,
        detail: "Sing through the end of each note.",
        hit,
      };
  }
  if (
    s.family === "attack" &&
    m.onsetCents !== null &&
    m.onsetCents > rule.accuracy
  )
    return {
      title: "Focus on the start",
      detail: "Imagine the pitch before your first sound.",
      hit,
    };
  const worst = notes.reduce(
    (a, b) => ((a?.absoluteCents ?? -1) >= (b.absoluteCents ?? -1) ? a : b),
    notes[0],
  );
  const signed = worst?.signedCents;
  if (signed != null && Math.abs(signed) >= 20) {
    const low = signed < 0;
    const octave = Math.abs(Math.abs(signed) - 1200) <= 90;
    const label =
      notes.length === 1 ? "Your pitch" : `Note ${notes.indexOf(worst) + 1}`;
    const distance = Math.abs(signed);
    const difference = octave
      ? "about an octave"
      : distance >= 150
        ? `about ${Math.round(distance / 100)} semitones`
        : `${Math.round(distance)} cents`;
    return {
      title:
        distance >= 100
          ? low
            ? "Aim higher"
            : "Aim lower"
          : low
            ? "Aim a little higher"
            : "Aim a little lower",
      detail: `${label} was ${difference} ${low ? "low" : "high"}.`,
      hit,
    };
  }
  if (m.coverage < rule.coverage)
    return {
      title: "Hold a little longer",
      detail: `Heard ${Math.round(m.coverage * 100)}% of the turn`,
      hit,
    };
  return {
    title: "Steady your sound",
    detail: "Keep an easy, even “ah”.",
    hit,
  };
}

/** Offer a route out of a repeatedly unsuccessful first lesson. Observe only
 * clear, comparable attempts. Never infer or change a comfortable range. */
export function starterHelp(attempts: Attempt[]) {
  const turns = attempts.slice(-3);
  if (turns.length < 3) return null;
  if (turns.every((a) => a.metrics.coverage === 0))
    return {
      message: "We couldn’t hear a clear pitch in your last three turns.",
      label: "Check your microphone",
      href: "#indstillinger/mic",
    };
  const outside = turns.map((a) => {
    const target = a.evidence?.targets[0],
      note = a.evidence?.take.notes[0],
      range = a.practice?.range;
    if (
      !target ||
      !range ||
      note?.signedCents == null ||
      note.metrics.coverage < 0.6 ||
      (note.matchedSeconds ?? 0) >= MATCH_SECONDS
    )
      return null;
    const heard = target.midi + note.signedCents / 100;
    return heard < range.low - 0.5
      ? "below"
      : heard > range.high + 0.5
        ? "above"
        : null;
  });
  const side = outside[0];
  if (!side || !outside.every((d) => d === side)) return null;
  return {
    message: `We heard your voice ${side} your training range in your last three turns.`,
    label: "Find your comfortable range",
    href: "#registertest/path",
  };
}
