import { isFirstMatch, stepById } from "../core/curriculum";
import { liveInstruction, livePitch, matchProgress } from "../core/feedback";
import { targetAt } from "../core/exercises";
import type { SessionTask } from "../core/plans";
import type { PitchFrame } from "../core/scoring";
import type { SessionPosition } from "../core/session";

/** Countdown beats last half a second and follow the heard audio clock.
 * Gaps in Missing Notes count toward listening, never toward sung time. */
export function turnCue(task: SessionTask, position: SessionPosition | null) {
  const { game, targets } = task;
  const step = stepById(task.step)!;
  const phase = position?.phase;
  const time = position?.time ?? -2;
  const single = targets.length === 1;
  if (!phase || phase === "ready")
    return {
      title: "Listen first",
      detail: game ? step.description : "You’ll sing after the countdown.",
    };
  if (phase === "finished")
    return { title: "All done", detail: "Saving your last turn…" };
  if (phase === "rest")
    return {
      title: "Take a breath",
      detail: "The next turn starts automatically.",
    };
  if (phase === "reference") {
    if (game?.format === "missing")
      return {
        title: "Listen to the phrase",
        detail: "Then sing only the pieces marked YOU.",
      };
    if (game?.format === "harmony" && game.tier === 2)
      return {
        title: "Hear the chord",
        detail: "Find the missing major third.",
      };
    if (game)
      return {
        title: "Hear your note",
        detail:
          game.format === "ground"
            ? "Keep this pitch when the backing starts."
            : "Sing it between the two backing notes.",
      };
    return {
      title: single ? "Listen to the note" : "Listen to the notes",
      detail:
        step.aids.piano !== "none"
          ? "You’ll sing with the guide next."
          : "Let the whole sound finish.",
    };
  }
  const active = targetAt(targets, time);
  if (!active) {
    const next = targets.find((t) => t.start > time);
    if (!next)
      return {
        title: "Listen to the ending",
        detail: "Your part is finished.",
      };
    const wait = next.start - time;
    if (wait > 1.5 + 1e-8)
      return {
        title: "Listen for your turn",
        detail: "Wait for the highlighted gap.",
      };
    return {
      title: `Sing in ${Math.max(1, Math.ceil(wait * 2 - 1e-8))}`,
      detail:
        game?.format === "missing"
          ? "Fill the next gap with your voice."
          : game
            ? "Take an easy breath."
            : "Start when the bar reaches the line.",
    };
  }
  const index = targets.indexOf(active);
  if (game?.format === "missing")
    return {
      title: "Sing now",
      detail: `Fill gap ${index + 1} of ${targets.length}`,
    };
  if (game?.format === "harmony")
    return {
      title: time < 0.6 ? "Sing now" : "Complete the chord",
      detail: single
        ? "Sing the missing third."
        : `Chord ${index + 1} of ${targets.length} · Sing the third`,
    };
  if (game?.format === "ground")
    return {
      title: time < 0.6 ? "Sing now" : "Hold your note",
      detail:
        game.tier === 1
          ? "Keep the beam level."
          : game.tier === 2
            ? "Let the backing note change under you."
            : "Hold steady across both chords.",
    };
  return {
    title: "Sing now",
    detail:
      step.aids.visual === "after"
        ? "Follow the rhythm. Results come later."
        : !single
          ? `Note ${index + 1} of ${targets.length} · Follow the bars`
          : step.family === "attack"
            ? "Aim for a clean first sound."
            : "Keep the mint dot on the bar.",
  };
}

export function GameTiming({
  task,
  position,
  frames = [],
  inputDelayMs = 0,
  hidden = false,
  starter: firstGoal = true,
}: {
  task: SessionTask;
  position: SessionPosition | null;
  frames?: PitchFrame[];
  inputDelayMs?: number;
  hidden?: boolean;
  starter?: boolean;
}) {
  const step = stepById(task.step)!;
  const cue = turnCue(task, position);
  const singing = position?.phase === "singing";
  const guide = !task.game && !hidden && step.aids.visual === "full";
  const starter = guide && firstGoal && isFirstMatch(step);
  const progress = starter ? matchProgress(task.targets[0], frames) : 0;
  const error =
    guide && singing
      ? livePitch(task.targets, frames, position.time, inputDelayMs)
      : null;
  const live =
    singing && guide && position.time > 0.5 && task.targets.length === 1;
  const matched = starter && progress >= 1;
  const title = live ? liveInstruction(error, starter) : cue.title;
  return (
    <div
      className={`session-cue ${matched ? "goal-hit" : ""}`}
      data-turn={
        singing && !!targetAt(task.targets, position.time) ? "sing" : "listen"
      }
    >
      <span className="eyebrow">
        {step.title} · LEVEL {step.tier}
      </span>
      <h1 aria-live="off">{title}</h1>
      {starter && singing ? (
        <div
          className="match-goal"
          role="progressbar"
          aria-label="Time on target"
          aria-valuenow={Math.round(progress * 100)}
        >
          <span>
            <i style={{ width: progress * 100 + "%" }} />
          </span>
          <strong>
            {matched ? "1 second matched!" : "Keep the mint dot in the band"}
          </strong>
        </div>
      ) : (
        <p>{cue.detail}</p>
      )}
    </div>
  );
}
