import type { SessionTask } from "../core/plans";
import type { SessionPosition } from "../core/session";

/** Timing only: no microphone frames, pitch values or accuracy enter this view.
 * Use the session's heard clock, never a CSS timer or input-latency offset. */
export function GameTiming({
  task,
  position,
}: {
  task: SessionTask;
  position: SessionPosition | null;
}) {
  const game = task.game!;
  const phase = position?.phase ?? "ready";
  const time = position?.time ?? -2;
  const listening = phase === "reference";
  const preparing = phase === "prepare";
  const singing = phase === "singing";
  const finished = phase === "rest" || phase === "finished";
  const glide = game.format === "glide";
  const segments = listening
    ? game.reference.map((t, i) => ({ ...t, label: `Note ${i + 1}` }))
    : glide
      ? [
          { start: 0, duration: task.targets[0].duration, label: "Hold" },
          {
            start: task.targets[0].duration,
            duration: task.targets[1].start - task.targets[0].duration,
            label: "Glide",
          },
          { ...task.targets[1], label: "Land" },
        ]
      : task.targets.map((t, i) => ({ ...t, label: `Note ${i + 1}` }));
  const duration = listening
    ? Math.max(...game.reference.map((t) => t.start + t.duration))
    : game.responseSeconds;
  const progress = Math.max(0, Math.min(1, time / duration));
  const active =
    listening || singing
      ? segments.findIndex(
          (s) => time + 1e-8 >= s.start && time + 1e-8 < s.start + s.duration,
        )
      : -1;
  const remaining = preparing ? Math.max(1, Math.ceil(-time)) : null;
  const action = preparing
    ? "Sing in"
    : listening
      ? "Listen"
      : singing
        ? glide
          ? (["Hold the start", "Glide now", "Land & hold"][active] ??
            "Keep singing")
          : time < 0.6
            ? "Sing now"
            : task.targets.length === 1
              ? "Hold the note"
              : `Sing note ${active + 1}`
        : finished
          ? "Voice off"
          : "Listen first";
  const detail = preparing
    ? "Start when the countdown reaches GO"
    : listening
      ? "Your turn comes after the countdown"
      : singing
        ? glide
          ? ([
              "Stay on the first note",
              "Keep your voice connected",
              "Stay on the second note until the bar ends",
            ][active] ?? "Keep your voice connected")
          : "Follow the timing · pitch feedback comes later"
        : finished
          ? game.format === "detective"
            ? "Next: listen to your take and judge it"
            : "This attempt is finished"
          : "The piano goes first";
  const ringProgress = preparing
    ? Math.max(0, Math.min(1, -time / game.prepare))
    : listening || singing
      ? progress
      : 0;
  const stage = listening ? 0 : preparing ? 1 : singing || finished ? 2 : -1;
  return (
    <div className="game-timing" data-phase={phase} data-active-slot={active}>
      <div className="timing-stages" aria-label="Round steps">
        {[
          "Listen",
          game.format === "memory" ? "Remember" : "Get ready",
          "Sing",
        ].map((label, i) => (
          <span key={label} aria-current={i === stage ? "step" : undefined}>
            {label}
          </span>
        ))}
      </div>
      <div className={`timing-action ${singing ? "is-your-turn" : ""}`}>
        <div>
          <strong aria-live="polite" aria-atomic="true">
            {action}
            {remaining !== null && (
              <span className="sr-only"> {remaining}</span>
            )}
          </strong>
          <small>{detail}</small>
        </div>
        <div className="timing-clock" aria-hidden="true">
          <svg viewBox="0 0 64 64">
            <circle className="clock-base" cx="32" cy="32" r="28" />
            <circle
              className="clock-fill"
              cx="32"
              cy="32"
              r="28"
              pathLength="100"
              strokeDasharray={`${ringProgress * 100} 100`}
            />
          </svg>
          <b>{remaining ?? (singing ? "GO" : listening ? "♪" : "—")}</b>
        </div>
      </div>
      <div className="timing-lane" aria-hidden="true">
        {segments.map((s, i) => (
          <span
            key={`${listening}:${i}`}
            className={active === i ? "current" : ""}
            style={{
              left: `${(s.start / duration) * 100}%`,
              width: `calc(${(s.duration / duration) * 100}% - 4px)`,
            }}
          >
            {s.label}
          </span>
        ))}
        {(listening || singing) && (
          <i
            className="timing-playhead"
            style={{ left: `${progress * 100}%` }}
          />
        )}
      </div>
    </div>
  );
}
