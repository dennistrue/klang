import { useState, useLayoutEffect, useRef } from "react";
import { Pause, Play, X } from "../components/Icons";
import { PitchLane } from "../components/PitchLane";
import { centsBetween } from "../core/exercises";
import type { PitchFrame } from "../core/scoring";
import {
  BAR,
  STEPS,
  PATTERNS,
  inKey,
  pitchName,
  position,
  type Track,
  type Run,
} from "./plan";
import { PyramidShape } from "./Setup";

export type PlayState = "loading" | "running" | "paused";
function pitchHint(frames: PitchFrame[], track: Track, time: number) {
  const { current, release, intro } = position(track, time);
  const last = frames.at(-1);
  if (intro)
    return track.preview ? "Listen to the chord" : "Join on the next 1";
  if (release) return "Take a breath";
  if (track.preview) return "Listen to the guide";
  if (
    !last?.hz ||
    last.time < current.start ||
    time - last.time > 0.2 + track.inputMs / 1000
  )
    return "Sing “ee”";
  const delta = Math.round(centsBetween(last.hz, current.midi));
  if (Math.abs(delta) <= 20) return "On pitch";
  return `${Math.abs(delta)}¢ ${delta > 0 ? "high" : "low"}`;
}

export function Stage({
  run,
  track,
  state,
  time,
  frames,
  warning,
  error,
  completed,
  pause,
  resume,
  exit,
  finish,
}: {
  run: Run;
  track: Track;
  state: PlayState;
  time: number;
  frames: PitchFrame[];
  warning: string;
  error: string;
  completed: number;
  pause: () => void;
  resume: () => void;
  exit: () => void;
  finish: () => void;
}) {
  const { pyramids, options } = run;
  const { preview, music, from, inputMs } = track;
  const roll = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState(390);
  useLayoutEffect(() => {
    if (!roll.current) return;
    const resize = new ResizeObserver(([entry]) => {
      const { height, width } = entry.contentRect;
      if (width)
        setHeight(
          Math.max(290, Math.min(570, Math.floor((height * 430) / width))),
        );
    });
    resize.observe(roll.current);
    return () => resize.disconnect();
  }, [state]);
  const { current, next, index, absolute, intro, release, beat } = position(
    track,
    time,
  );
  const n = Math.floor(absolute / STEPS),
    step = absolute % STEPS;
  const pyramid = pyramids[n];
  const name = (midi: number) => inKey(midi, pyramid.root, options.pattern);
  const nextPitch =
    next && (step === STEPS - 1 ? pitchName(next.midi) : name(next.midi));
  const running = state === "running";
  const label = intro
    ? "Get ready"
    : release
      ? "Release"
      : preview
        ? "Listen"
        : "Hold “ee”";
  const nextLabel = !next
    ? "Finish"
    : step === 4
      ? "Repeat the top"
      : step === STEPS - 1
        ? "Next pyramid"
        : "Next";
  const progress =
    (from + Math.max(0, time / BAR - 1)) / (pyramids.length * STEPS);
  return (
    <main className="pyr-stage" aria-label="Pyramid practice">
      <header>
        <button aria-label="Back to setup" onClick={exit}>
          <X size={21} />
        </button>
        <span>{preview ? "Preview" : PATTERNS[options.pattern].label}</span>
        <span>
          Pyramid {n + 1} / {pyramids.length}
        </span>
      </header>
      <div className="pyr-progress">
        <i style={{ transform: `scaleX(${Math.min(1, progress)})` }} />
      </div>
      {running ? (
        <>
          <PyramidShape
            pyramid={pyramid}
            pattern={options.pattern}
            active={intro ? -1 : step}
          />
          <section
            className={`pyr-cue ${release ? "release" : ""}`}
            aria-live="polite"
            aria-atomic="true"
          >
            <h1>{label}</h1>
            <span>
              {intro ? "First" : release ? nextLabel : name(current.midi)}
              {intro
                ? ` · ${name(current.midi)}`
                : release && next
                  ? ` · ${nextPitch}`
                  : ""}
            </span>
          </section>
          <div
            className="pyr-beats"
            role="group"
            aria-label={beat < 0 ? "Count-in" : `Beat ${beat + 1} of 4`}
          >
            {[1, 2, 3, 4].map((b) => (
              <span key={b} aria-current={beat + 1 === b ? "step" : undefined}>
                {b}
              </span>
            ))}
          </div>
          <div className="pyr-roll" ref={roll}>
            <PitchLane
              laneHeight={height}
              scale={pyramid.notes}
              phase={preview ? "reference" : intro ? "prepare" : "singing"}
              cueLabel={
                release ? "REST" : intro ? "READY" : preview ? "LISTEN" : "SING"
              }
              time={time}
              frames={frames}
              inputDelayMs={inputMs}
              formatNote={(midi) =>
                pyramid.notes.includes(midi) ? name(midi) : pitchName(midi)
              }
              targets={music.targets.slice(
                Math.max(0, index - step),
                index - step + STEPS + 1,
              )}
            />
          </div>
          <footer>
            <div>
              <strong>{pitchHint(frames, track, time)}</strong>
              <span>
                {intro
                  ? `Start on ${name(current.midi)}`
                  : next
                    ? `${nextLabel} · ${nextPitch}`
                    : "Last note"}
              </span>
            </div>
            <button className="secondary" onClick={pause}>
              <Pause size={17} />
              Pause
            </button>
          </footer>
        </>
      ) : (
        <section className="pyr-hold">
          <PyramidShape
            pyramid={pyramid}
            pattern={options.pattern}
            active={step}
          />
          <h1>{state === "loading" ? "Getting ready…" : "Paused"}</h1>
          {error && <p role="alert">{error}</p>}
          {warning && <p role="alert">{warning}</p>}
          {state === "paused" && (
            <>
              {!error && (
                <p>Listen for the count-in, then pick up where you left off.</p>
              )}
              <button className="primary" onClick={resume}>
                <Play size={16} /> {error ? "Try again" : "Resume"}
              </button>
              {completed > 0 && (
                <button className="secondary" onClick={finish}>
                  Finish &amp; see results
                </button>
              )}
            </>
          )}
          <button className="text-button" onClick={exit}>
            Back to setup
          </button>
        </section>
      )}
    </main>
  );
}
