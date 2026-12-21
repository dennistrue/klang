import { useId } from "react";
import type { SessionPosition } from "../core/session";
import { nearTarget, matchedSeconds, noteBins } from "../core/pitchGoal";
import { centsBetween, hzToMidi, noteName, targetAt } from "../core/exercises";
import type { Target } from "../core/exercises";
import type { PitchFrame } from "../core/scoring";
/** Time flows right to left through a fixed singing line. Silence is a gap,
 * never a zero-frequency point. Targets and voice share the same audio clock.
 */
export function PitchLane({
  targets,
  frames,
  time,
  inputDelayMs = 0,
  tall = false,
  rhythmOnly = false,
  starter = false,
  phase,
  formatNote = noteName,
  cueLabel,
  laneHeight,
  scale,
}: {
  targets: Target[];
  frames: PitchFrame[];
  time: number;
  inputDelayMs?: number;
  tall?: boolean;
  rhythmOnly?: boolean;
  starter?: boolean;
  phase?: SessionPosition["phase"];
  formatNote?: typeof noteName;
  cueLabel?: string;
  laneHeight?: number;
  scale?: number[];
}) {
  if (rhythmOnly) frames = [];
  const clip = useId();
  const height = laneHeight ?? (tall ? 500 : 315);
  const pitches = targets.map((t) => t.midi);
  const low = Math.min(...pitches, ...(scale ?? [])) - 2,
    high = Math.max(...pitches, ...(scale ?? [])) + 2;
  const hitX = 105 + Math.min(100, inputDelayMs * 0.092),
    speed = 92,
    x = (t: number) => hitX + (t - time) * speed;
  const y = (m: number) =>
    rhythmOnly
      ? height / 2
      : height - 55 - ((m - low) / (high - low)) * (height - 113);
  const current = targetAt(targets, time),
    last = frames.at(-1);
  const live =
    last?.hz && time - last.time < 0.18 + inputDelayMs / 1000
      ? hzToMidi(last.hz)
      : null;
  const voiceTarget = last && targetAt(targets, last.time);
  const error =
    live !== null && voiceTarget
      ? centsBetween(last!.hz!, voiceTarget.midi)
      : null;
  const onPitch =
    error !== null && (starter ? nearTarget(error) : Math.abs(error) <= 20);
  const markerX = last ? Math.max(46, Math.min(430, x(last.time))) : hitX;
  const markerY =
    live === null ? 0 : Math.max(33, Math.min(height - 31, y(live)));
  const showGoal = starter && !rhythmOnly;
  const singing = phase === "singing";
  const recent =
    singing &&
    !rhythmOnly &&
    targets.find((t) => {
      const elapsed = time - inputDelayMs / 1000 - t.start - t.duration;
      return elapsed >= 0 && elapsed < 0.45;
    });
  let path = "",
    previous = -1;
  for (const f of frames) {
    if (f.time < time - 1.1) continue;
    if (f.hz === null || f.hz <= 0 || !Number.isFinite(f.hz)) {
      previous = -1;
      continue;
    }
    const py = Math.max(33, Math.min(height - 31, y(hzToMidi(f.hz))));
    path += `${previous < 0 || f.time - previous > 0.12 ? "M" : "L"}${x(f.time).toFixed(2)},${py.toFixed(2)} `;
    previous = f.time;
  }
  const rows = Array.from({ length: high - low + 1 }, (_, i) => low + i);
  return (
    <div
      className={`pitch-lane ${onPitch ? "on-pitch" : ""} ${showGoal ? "has-target-band" : ""}`}
    >
      <svg
        viewBox={`0 0 430 ${height}`}
        role="img"
        aria-label={
          rhythmOnly
            ? "Rhythm lane: sing when the blocks reach the line. Pitch and your voice are hidden."
            : "Pitch lane: notes move from right to left. Sing when they reach the fixed line."
        }
      >
        <defs>
          <clipPath id={clip}>
            <rect x="46" y="30" width="384" height={height - 57} rx="8" />
          </clipPath>
        </defs>
        {showGoal && (
          <rect
            x={46}
            y={y(targets[0].midi + 0.5)}
            width={384}
            height={y(targets[0].midi - 0.5) - y(targets[0].midi + 0.5)}
            rx={12}
            className="target-band"
          />
        )}
        {!rhythmOnly &&
          rows
            .filter((n, i) =>
              scale ? scale.includes(n) : rows.length <= 12 || i % 2 === 0,
            )
            .map((n) => (
              <g key={n}>
                <line
                  x1="46"
                  x2="430"
                  y1={y(n)}
                  y2={y(n)}
                  className="lane-grid"
                />
                <text
                  x="34"
                  y={y(n) + 4}
                  textAnchor="end"
                  className="axis-label"
                >
                  {formatNote(n)}
                </text>
              </g>
            ))}
        <rect
          x={hitX - 9}
          y="30"
          width="18"
          height={height - 57}
          rx="9"
          className="hit-zone"
        />
        <g clipPath={`url(#${clip})`}>
          {targets.map((t, i) => (
            <g
              key={i}
              className={`lane-note ${current === t ? "current" : ""} ${onPitch && voiceTarget === t ? "note-hit" : ""}`}
              data-note-index={i}
            >
              <rect
                x={x(t.start)}
                y={y(t.midi) - 13}
                width={t.duration * speed - 4}
                height="26"
                rx="8"
              />
              {!rhythmOnly && x(t.start + t.duration) > hitX + 52 && (
                <text
                  x={Math.max(hitX + 15, x(t.start) + 12)}
                  y={y(t.midi) + 4}
                >
                  {formatNote(t.midi)}
                </text>
              )}
            </g>
          ))}
          <path d={path} className="voice-trail" />
        </g>
        <line
          x1={hitX}
          x2={hitX}
          y1="27"
          y2={height - 25}
          className="hit-line"
        />
        {singing && onPitch && (
          <g
            className="pitch-sparkles"
            transform={`translate(${markerX} ${markerY})`}
            aria-hidden="true"
          >
            <circle r="16" className="voice-halo" />
            {[
              [16, -19],
              [-14, -21],
              [20, 15],
              [-18, 10],
            ].map(([dx, dy], i) => (
              <g key={i} transform={`translate(${dx} ${dy})`}>
                <path
                  style={{ animationDelay: `${-i * 0.19}s` }}
                  d="M0 -6 Q1 -1 5 0 Q1 1 0 6 Q-1 1 -5 0 Q-1 -1 0 -6"
                />
              </g>
            ))}
          </g>
        )}
        {recent && (
          <g
            aria-hidden="true"
            key={recent.start}
            transform={`translate(${hitX - (inputDelayMs * speed) / 1000} ${y(recent.midi)})`}
          >
            <circle
              r="21"
              className={`note-end ${matchedSeconds(noteBins(recent, frames)) >= recent.duration * 0.6 ? "clear" : "miss"}`}
            />
          </g>
        )}
        {live !== null && (
          <circle cx={markerX} cy={markerY} r="7" className="voice-dot" />
        )}
        <text x={hitX} y={height - 5} textAnchor="middle" className="hit-label">
          {cueLabel ??
            (phase === "reference" || phase === "ready"
              ? "LISTEN"
              : time < 0
                ? "READY"
                : singing
                  ? "SING"
                  : "NOW")}
        </text>
      </svg>
      <div className="lane-legend">
        <span>
          <i />
          {rhythmOnly
            ? "Note duration"
            : showGoal
              ? "Target band"
              : "Target note"}
        </span>
        <span>
          {!rhythmOnly && <i />}
          {rhythmOnly ? "Results after the session" : "Your voice"}
        </span>
      </div>
    </div>
  );
}
