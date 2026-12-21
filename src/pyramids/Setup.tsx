import { useState } from "react";
import {
  ArrowLeft,
  ChartNoAxesCombined,
  ChevronDown,
  Headphones,
  Mic,
  Play,
  RefreshCw,
  SlidersHorizontal,
} from "../components/Icons";
import { MonitoringControls } from "../components/MonitoringControls";
import type { VoiceRange } from "../core/exercises";
import {
  BPM,
  LENGTHS,
  PATTERNS,
  firstRoot,
  inKey,
  keySummary,
  lengthLabel,
  minSpan,
  pitchName,
  rootLimits,
  type Options,
  type Pattern,
  type Pyramid,
  type Run,
} from "./plan";

export function PyramidShape({
  pyramid,
  pattern,
  active = -1,
}: {
  pyramid: Pyramid;
  pattern: Pattern;
  active?: number;
}) {
  const { root, notes } = pyramid;
  const span = Math.max(...notes) - root;
  const points = notes.map((midi, i) => [
    i * 10 + 5,
    88 - (65 * (midi - root)) / span,
  ]);
  const name = (midi: number) => inKey(midi, root, pattern);
  return (
    <div
      className="pyr-shape"
      role="img"
      aria-label={notes.map(name).join(", ")}
    >
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <path
          d={`M0 94 L${points.map((point) => point.join(" ")).join(" ")} L100 94 L100 100 H0 Z`}
        />
        <polyline
          points={points.map((point) => point.join(",")).join(" ")}
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      {notes.map((midi, i) => (
        <span
          key={i}
          style={{ left: points[i][0] + "%", top: points[i][1] + "%" }}
          className={i === active ? "current" : i < active ? "passed" : ""}
          aria-hidden="true"
        >
          <b>{name(midi).slice(0, -1)}</b>
          <i />
        </span>
      ))}
    </div>
  );
}

const groups: [string, Pattern[]][] = [
  ["Original", ["major"]],
  ["Fixed intervals", ["half", "whole", "thirds", "wide"]],
  ["Changing intervals", ["minor", "pentatonic", "alternate", "mixed"]],
];

export function SetupHeader() {
  return (
    <header className="pyr-top">
      <a href="#sti">
        <ArrowLeft size={18} /> Your path
      </a>
      <a href="#pyramids/progress">
        <ChartNoAxesCombined size={18} /> Progress
      </a>
    </header>
  );
}

export function Setup({
  run,
  range,
  change,
  start,
  shuffle,
}: {
  run: Run;
  range: VoiceRange;
  change: (options: Partial<Options>) => void;
  start: (preview: boolean) => void;
  shuffle: () => void;
}) {
  const { options, pyramids } = run;
  const { pattern, count, guide, shift } = options;
  const limits = rootLimits(pattern, range);
  const roots = Array.from(
    { length: limits.high - limits.low + 1 },
    (_, i) => limits.low + i,
  );
  const [detail, setDetail] = useState(false);
  const isMixed = pattern === "mixed" || (shift === "mixed" && count > 1);
  const advice =
    guide === "solo"
      ? "Listen for each note during the rest."
      : "Use headphones for scoring.";
  return (
    <main className="pyr-paper pyr-setup">
      <SetupHeader />
      <h1>Pyramids</h1>
      <p className="pyr-instruction">
        Hold “ee” on <strong>1–2–3</strong>. Rest on <strong>4</strong>. Sing
        the top note twice with a rest in between.
      </p>
      <div className="pyr-example">
        <PyramidShape pyramid={pyramids[0]} pattern={pattern} />
        <div className="pyr-keys">
          <span>{keySummary(run)}</span>
          <span>{BPM} bpm</span>
        </div>
      </div>
      <div className="pyr-options">
        {range.high - range.low < minSpan("major") && (
          <p className="notice">
            The original major scale needs seven semitones. These smaller steps
            fit your range.
          </p>
        )}
        <div className="pyr-select-row">
          <label className="pyr-select">
            <span>Pattern</span>
            <select
              aria-label="Pattern"
              value={pattern}
              onChange={(event) =>
                change({
                  pattern: event.currentTarget.value as Pattern,
                  start: "auto",
                })
              }
            >
              {groups.map(([group, items]) => (
                <optgroup key={group} label={group}>
                  {items.map((id) => {
                    const available = minSpan(id) <= range.high - range.low;
                    return (
                      <option key={id} value={id} disabled={!available}>
                        {PATTERNS[id].label}
                        {!available ? ` · needs ${minSpan(id)} semitones` : ""}
                      </option>
                    );
                  })}
                </optgroup>
              ))}
            </select>
            <ChevronDown size={18} />
          </label>
          {isMixed && (
            <button
              className="pyr-shuffle"
              onClick={shuffle}
              aria-label="Shuffle intervals"
            >
              <RefreshCw size={21} />
            </button>
          )}
        </div>
        <fieldset className="pyr-length">
          <legend>Pyramids</legend>
          <div>
            {LENGTHS.map((n) => (
              <button
                key={n}
                aria-pressed={count === n}
                aria-label={`${n} ${n === 1 ? "pyramid" : "pyramids"} · ${lengthLabel(n)}`}
                onClick={() => change({ count: n })}
              >
                <strong>{n}</strong>
                <small>{lengthLabel(n)}</small>
              </button>
            ))}
          </div>
        </fieldset>
        <details
          className="pyr-settings"
          onToggle={(e) => setDetail(e.currentTarget.open)}
        >
          <summary>
            <SlidersHorizontal size={19} />
            Key &amp; sound
            <span>
              {detail
                ? ""
                : guide === "solo"
                  ? "Solo"
                  : guide === "sine"
                    ? "Sine tone"
                    : "Piano"}
            </span>
            <ChevronDown size={18} />
          </summary>
          <div className="pyr-tuning">
            <label className="pyr-select">
              <span>First note</span>
              <select
                aria-label="First note"
                value={options.start}
                onChange={(e) =>
                  change({
                    start:
                      e.target.value === "auto"
                        ? "auto"
                        : Number(e.target.value),
                  })
                }
              >
                <option value="auto">
                  Auto ·{" "}
                  {pitchName(firstRoot({ ...options, start: "auto" }, limits))}
                </option>
                {roots.map((root) => (
                  <option
                    key={root}
                    value={root}
                    disabled={
                      firstRoot({ ...options, start: root }, limits) !== root
                    }
                  >
                    {pitchName(root)}
                  </option>
                ))}
              </select>
              <ChevronDown size={18} />
            </label>
            {count > 1 && roots.length > 1 && (
              <label className="pyr-select">
                <span>Key changes</span>
                <select
                  aria-label="Key changes"
                  value={shift}
                  onChange={(e) =>
                    change({
                      shift:
                        e.target.value === "mixed"
                          ? "mixed"
                          : e.target.value === "2"
                            ? 2
                            : 1,
                    })
                  }
                >
                  <option value={1}>Half steps</option>
                  <option value={2} disabled={roots.length < 3}>
                    Whole steps
                  </option>
                  <option value="mixed" disabled={roots.length < 3}>
                    Mixed jumps
                  </option>
                </select>
                <ChevronDown size={18} />
              </label>
            )}
            <label className="pyr-select">
              <span>Tone guide</span>
              <select
                aria-label="Tone guide"
                value={guide}
                onChange={(e) =>
                  change({ guide: e.target.value as Options["guide"] })
                }
              >
                <option value="piano">Piano</option>
                <option value="sine">Sine tone</option>
                <option value="solo">Solo · cues in rests</option>
              </select>
              <ChevronDown size={18} />
            </label>
            <p>
              Training range{" "}
              <a href="#indstillinger">
                {pitchName(range.low)}–{pitchName(range.high)}
              </a>
              .{" "}
              {pattern === "major"
                ? "The original starts on G2 and moves up a half step each time. Auto fits the run to your voice."
                : "The starting note moves between pyramids when your range allows."}{" "}
              Solo keeps the piano quiet while you sing.
            </p>
            <MonitoringControls compact />
          </div>
        </details>
      </div>
      <div className="pyr-actions">
        <p>
          {guide !== "solo" && <Headphones size={16} />}
          {advice}
        </p>
        <div>
          <button className="secondary" onClick={() => start(true)}>
            <Play size={16} />
            Preview
          </button>
          <button className="primary" onClick={() => start(false)}>
            <Mic size={18} />
            Sing &amp; score
          </button>
        </div>
      </div>
    </main>
  );
}
