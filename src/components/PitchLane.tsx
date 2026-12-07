import { useId } from "react";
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
}: {
  targets: Target[];
  frames: PitchFrame[];
  time: number;
  inputDelayMs?: number;
  tall?: boolean;
  rhythmOnly?: boolean;
}) {
  if (rhythmOnly) frames = [];
  const clip = useId();
  const height = tall ? 500 : 315;
  const low = Math.min(...targets.map((t) => t.midi)) - 2,
    high = Math.max(...targets.map((t) => t.midi)) + 2;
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
  const onPitch =
    live !== null &&
    voiceTarget &&
    Math.abs(centsBetween(last!.hz!, voiceTarget.midi)) < 20;
  let path = "",
    previous = -1;
  for (const f of frames) {
    if (f.time < time - 1.1) continue;
    if (f.hz === null || f.hz <= 0 || !Number.isFinite(f.hz)) {
      previous = -1;
      continue;
    }
    const py = y(hzToMidi(f.hz));
    path += `${previous < 0 || f.time - previous > 0.12 ? "M" : "L"}${x(f.time).toFixed(2)},${py.toFixed(2)} `;
    previous = f.time;
  }
  const rows = Array.from({ length: high - low + 1 }, (_, i) => low + i);
  return (
    <div className={`pitch-lane ${onPitch ? "on-pitch" : ""}`}>
      <svg
        viewBox={`0 0 430 ${height}`}
        role="img"
        aria-label={
          rhythmOnly
            ? "Rytmebane: syng, når blokkene rammer linjen. Tonehøjde og din stemme vises ikke."
            : "Tonebane: tonerne bevæger sig fra højre mod venstre. Syng, når de rammer den faste linje."
        }
      >
        <defs>
          <clipPath id={clip}>
            <rect x="46" y="30" width="384" height={height - 57} rx="8" />
          </clipPath>
        </defs>
        {!rhythmOnly &&
          rows
            .filter((_, i) => rows.length <= 12 || i % 2 === 0)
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
                  {noteName(n)}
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
              className={`lane-note ${current === t ? "current" : ""}`}
              data-note-index={i}
            >
              <rect
                x={x(t.start)}
                y={y(t.midi) - 13}
                width={t.duration * speed - 4}
                height="26"
                rx="8"
              />
              {!rhythmOnly && (
                <text x={x(t.start) + 12} y={y(t.midi) + 4}>
                  {noteName(t.midi)}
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
        {live !== null && (
          <circle
            cx={Math.max(46, Math.min(430, x(last!.time)))}
            cy={Math.max(33, Math.min(height - 31, y(live)))}
            r="7"
            className="voice-dot"
          />
        )}
        <text x={hitX} y={height - 5} textAnchor="middle" className="hit-label">
          {time < 0 ? "SNART" : "NU"}
        </text>
      </svg>
      <div className="lane-legend">
        <span>
          <i />
          {rhythmOnly ? "Tonens varighed" : "Måltone"}
        </span>
        <span>
          {!rhythmOnly && <i />}
          {rhythmOnly ? "Resultat efter passet" : "Din stemme"}
        </span>
      </div>
    </div>
  );
}
