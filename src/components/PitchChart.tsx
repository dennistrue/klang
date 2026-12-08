import { useEffect, useRef, useState } from "react";
import { hzToMidi, noteName, durationOf } from "../core/exercises";
import type { Target } from "../core/exercises";
import type { PitchFrame } from "../core/scoring";
export function PitchChart({
  targets,
  frames,
  time,
  active,
}: {
  targets: Target[];
  frames: PitchFrame[];
  time: number;
  active: boolean;
}) {
  const container = useRef<HTMLDivElement>(null),
    [width, setWidth] = useState(720);
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) =>
      setWidth(Math.min(720, Math.max(240, entry.contentRect.width))),
    );
    if (container.current) observer.observe(container.current);
    return () => observer.disconnect();
  }, []);
  const low = Math.min(...targets.map((t) => t.midi)) - 2,
    high = Math.max(...targets.map((t) => t.midi)) + 2;
  const plotWidth = width - 80;
  const duration = durationOf(targets),
    x = (t: number) => 48 + (t / duration) * plotWidth,
    y = (m: number) => 190 - ((m - low) / (high - low)) * 148;
  const lines = Array.from({ length: high - low + 1 }, (_, i) => low + i);
  let path = "",
    previous = -1;
  frames.forEach((f) => {
    if (f.hz === null) {
      previous = -1;
      return;
    }
    const midi = Math.max(low - 0.3, Math.min(high + 0.3, hzToMidi(f.hz)));
    path += `${previous < 0 || f.time - previous > 0.12 ? "M" : "L"}${x(f.time).toFixed(1)},${y(midi).toFixed(1)} `;
    previous = f.time;
  });
  return (
    <div className="pitch-chart" ref={container}>
      <svg
        viewBox={`0 0 ${width} 240`}
        role="img"
        aria-label="Pitch chart: the gold blocks are target notes; the light line is your voice"
      >
        {lines.map((n) => (
          <g key={n}>
            <line
              x1="48"
              x2={width - 32}
              y1={y(n)}
              y2={y(n)}
              stroke="currentColor"
              opacity=".1"
              strokeDasharray="3 5"
            />
            <text x="35" y={y(n) + 4} textAnchor="end" className="axis-label">
              {noteName(n)}
            </text>
          </g>
        ))}
        {targets.map((t, i) => (
          <g key={i}>
            <rect
              x={x(t.start)}
              y={y(t.midi) - 10}
              width={(t.duration / duration) * plotWidth - 5}
              height="20"
              rx="6"
              fill="var(--note-fill)"
            />
            <line
              x1={x(t.start) + 8}
              x2={x(t.start + t.duration) - 13}
              y1={y(t.midi)}
              y2={y(t.midi)}
              stroke="var(--note-border)"
              strokeWidth="1"
              strokeDasharray="4 4"
            />
          </g>
        ))}
        <path
          d={path}
          fill="none"
          stroke="var(--voice)"
          strokeWidth="2.5"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
        {active && (
          <g>
            <line
              x1={x(time)}
              x2={x(time)}
              y1="24"
              y2="201"
              stroke="var(--voice)"
              strokeWidth="1.5"
            />
            <circle cx={x(time)} cy="24" r="4" fill="var(--voice)" />
          </g>
        )}
        {Array.from({ length: Math.floor(duration) + 1 }, (_, i) => (
          <text
            key={i}
            x={x(i)}
            y="223"
            textAnchor="middle"
            className="axis-label"
          >
            {i} s
          </text>
        ))}
      </svg>
    </div>
  );
}
