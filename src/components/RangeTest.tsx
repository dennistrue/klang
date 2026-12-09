import { useEffect, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Check,
  Mic,
  Play,
  RotateCcw,
  Square,
  X,
} from "./Icons";
import { AudioEngine, audioError } from "../core/audio";
import { hzToMidi, noteName } from "../core/exercises";
import type { VoiceRange } from "../core/exercises";
import { measureRangeMovement, RANGE_CAPTURE_SECONDS } from "../core/range";
import type { RangeDirection } from "../core/range";
import type { PitchFrame } from "../core/scoring";
import { useMonitoring } from "../hooks/useMonitoring";
import { useMicrophone } from "../hooks/useMicrophone";
import { MicrophoneStatus, MicrophoneGuide } from "./MicrophoneInfo";
import {
  loadVoiceSettings,
  saveComfortRange,
  snoozeRangeSuggestion,
  trainingRange,
} from "../core/voiceRange";
import "./range.css";

type Phase =
  "ready" | "permission" | "countdown" | "recording" | "confirm" | "review";
export function RangeTest({
  onExit,
  onApply,
  extension,
}: {
  onExit: () => void;
  onApply: (range: VoiceRange) => void;
  extension?: "low" | "high";
}) {
  const [saved] = useState(loadVoiceSettings);
  const side = saved.profile?.active ? extension : undefined;
  const [engine] = useState(() => new AudioEngine());
  const [phase, setPhase] = useState<Phase>("ready");
  const [direction, setDirection] = useState<RangeDirection>(side || "anchor");
  const [low, setLow] = useState<number | null>(
    side ? saved.profile!.comfortable.low : null,
  );
  const [high, setHigh] = useState<number | null>(
    side ? saved.profile!.comfortable.high : null,
  );
  const [candidate, setCandidate] = useState<number | null>(null);
  const [count, setCount] = useState(3);
  const [frames, setFrames] = useState<PitchFrame[]>([]);
  const [error, setError] = useState("");
  const [playing, setPlaying] = useState(false);
  const generation = useRef(0);
  const heading = useRef<HTMLHeadingElement>(null);
  const monitoring = useMonitoring();
  const microphone = useMicrophone(engine);
  const busy = ["permission", "countdown", "recording"].includes(phase);
  const previous =
    direction === "low" ? low : direction === "high" ? high : null;
  const atEdge =
    previous !== null &&
    (direction === "low" ? previous <= 36.15 : previous >= 83.85);
  useEffect(() => {
    engine.setMonitoring(monitoring.enabled ? monitoring.level : 0);
  }, [engine, monitoring.enabled, monitoring.level]);
  useEffect(
    () => () => {
      generation.current++;
      engine.close();
    },
    [engine],
  );
  function stop(message = "") {
    generation.current++;
    engine.stop();
    setPlaying(false);
    setFrames([]);
    setError(message);
    if (busy) setPhase("ready");
  }
  useEffect(() => {
    const hidden = () => {
      if (document.hidden && (busy || playing))
        stop(
          "Measurement paused. Your confirmed notes are kept; try this step again.",
        );
    };
    document.addEventListener("visibilitychange", hidden);
    return () => document.removeEventListener("visibilitychange", hidden);
  });
  useEffect(() => {
    window.scrollTo(0, 0);
    heading.current?.focus({ preventScroll: true });
  }, [direction, phase === "confirm", phase === "review"]);
  async function measure() {
    const run = ++generation.current;
    setError("");
    setFrames([]);
    setCandidate(null);
    setPhase("permission");
    const fail = (message: string) => {
      if (run === generation.current) {
        engine.stop();
        setPhase("ready");
        setError(message);
      }
    };
    try {
      await engine.sing(
        [{ midi: 60, start: 0, duration: RANGE_CAPTURE_SECONDS }],
        (n) => {
          if (run === generation.current) {
            setCount(n);
            setPhase(n ? "countdown" : "recording");
          }
        },
        (f) => {
          if (run === generation.current) setFrames((old) => [...old, f]);
        },
        (readings) => {
          if (run !== generation.current) return;
          try {
            const r = measureRangeMovement(
              readings,
              direction,
              previous ?? undefined,
            );
            setCandidate(r.pitch);
            setPhase("confirm");
          } catch (e) {
            fail((e as Error).message);
          }
        },
        fail,
        undefined,
        monitoring.enabled ? monitoring.level : 0,
      );
    } catch (e) {
      fail(audioError(e));
    }
  }
  function comfortable() {
    if (candidate === null) return;
    if (direction === "anchor") {
      setLow(candidate);
      setHigh(candidate);
      setDirection("low");
    } else if (direction === "low") setLow(candidate);
    else setHigh(candidate);
    setCandidate(null);
    setError("");
    setFrames([]);
    setPhase(side ? "review" : "ready");
  }
  function finishDirection() {
    setError("");
    setCandidate(null);
    setFrames([]);
    if (side) {
      try {
        snoozeRangeSuggestion();
        onExit();
      } catch {
        setError(
          "Could not save your reminder preference. Your range is unchanged.",
        );
      }
    } else if (direction === "low") {
      setDirection("high");
      setPhase("ready");
    } else if (direction === "high") setPhase("review");
    else setPhase("ready");
  }
  async function guide() {
    const midi = Math.round(
      Math.max(
        36,
        Math.min(
          84,
          (previous ?? (saved.low + saved.high) / 2) +
            (direction === "low" ? -1 : direction === "high" ? 1 : 0),
        ),
      ),
    );
    setPlaying(true);
    setError("");
    const run = ++generation.current;
    const done = () => {
      if (run === generation.current) setPlaying(false);
    };
    try {
      await engine.reference(
        [{ midi, start: 0, duration: 1.2 }],
        () => {},
        done,
        (m) => {
          done();
          setError(m);
        },
      );
    } catch (e) {
      done();
      setError(audioError(e));
    }
  }
  let training: VoiceRange | null = null,
    problem = "";
  if (low !== null && high !== null) {
    try {
      training = trainingRange({ low, high });
    } catch (e) {
      problem = (e as Error).message;
    }
  }
  function apply() {
    if (low === null || high === null || !training) return;
    try {
      const next = saveComfortRange({ low, high }, side || "test");
      stop();
      onApply({ low: next.low, high: next.high });
    } catch (e) {
      setError(
        (e as Error).message || "Your range could not be saved. Try again.",
      );
    }
  }
  function restart() {
    stop();
    setLow(side ? saved.profile!.comfortable.low : null);
    setHigh(side ? saved.profile!.comfortable.high : null);
    setDirection(side || "anchor");
    setPhase("ready");
  }
  const title =
    phase === "review"
      ? "Room to sing comfortably"
      : phase === "confirm"
        ? "Did that feel and sound comfortable?"
        : direction === "anchor"
          ? "Start somewhere easy"
          : direction === "low"
            ? "A little lower?"
            : "A little higher?";
  const valid = frames
    .filter((f) => f.hz !== null && Number.isFinite(f.hz))
    .map((f) => ({ time: f.time, midi: hzToMidi(f.hz!) }))
    .filter((f) => f.midi >= 36 && f.midi <= 84);
  const latest = frames.at(-1);
  const bottom = Math.min(previous ?? 60, ...valid.map((f) => f.midi)) - 2;
  const top = Math.max(previous ?? 60, ...valid.map((f) => f.midi)) + 2;
  const y = (midi: number) => 140 - ((midi - bottom) / (top - bottom)) * 120;
  let path = "";
  let lastTime = -1;
  for (const f of valid) {
    path += `${lastTime < 0 || f.time - lastTime > 0.15 ? "M" : "L"}${20 + (f.time / 4) * 280},${y(f.midi)} `;
    lastTime = f.time;
  }
  return (
    <div className="lesson range-test comfort-test">
      <header className="lesson-header">
        <button
          className="icon-button"
          onClick={() => {
            stop();
            onExit();
          }}
          aria-label="Exit range test"
        >
          <X size={25} />
        </button>
        <div className="lesson-progress">
          <div className="lesson-meta">
            <span>
              {side ? "A small range check" : "Find your comfortable range"}
            </span>
            <span>
              {phase === "review"
                ? "Your result"
                : direction === "anchor"
                  ? "Start"
                  : direction === "low"
                    ? "Explore down"
                    : "Explore up"}
            </span>
          </div>
        </div>
      </header>
      <main className="lesson-main">
        <div className="lesson-heading">
          <span className="eyebrow">COMFORT, NOT A PITCH SCORE</span>
          <h1 ref={heading} tabIndex={-1}>
            {title}
          </h1>
          <p>
            {phase === "review"
              ? "Your everyday notes sit a little inside your confirmed limits."
              : phase === "confirm"
                ? "Only you can judge comfort. It is fine if the note was not perfectly in tune."
                : direction === "anchor"
                  ? "Sing any easy “ah”. There is no correct note to match."
                  : "Move gently about one small step, then linger briefly. Stop whenever you have had enough."}
          </p>
        </div>
        {phase === "countdown" && (
          <div className="countdown-stage">
            <div className="countdown" role="status">
              <strong>{count}</strong>
            </div>
            <p>Get ready to sing comfortably</p>
          </div>
        )}
        {phase === "recording" && (
          <div className="comfort-live">
            <strong role="status">
              {latest?.hz ? "Voice detected" : "Listening for your voice…"}
            </strong>
            <p>
              {direction === "anchor"
                ? "An easy sound"
                : direction === "low"
                  ? "Explore gently down"
                  : "Explore gently up"}
            </p>
            <svg
              viewBox="0 0 320 165"
              role="img"
              aria-label="Your voice movement, without a target pitch"
            >
              <text x="12" y="14">
                Higher
              </text>
              <text x="12" y="160">
                Lower
              </text>
              <path d={path} />
              {valid.at(-1) && (
                <circle
                  cx={20 + (valid.at(-1)!.time / 4) * 280}
                  cy={y(valid.at(-1)!.midi)}
                  r="5"
                />
              )}
            </svg>
            <div
              className="time-progress"
              role="progressbar"
              aria-label="Range measurement time"
              aria-valuemin={0}
              aria-valuemax={4}
              aria-valuenow={latest?.time || 0}
            >
              <span style={{ width: `${((latest?.time || 0) / 4) * 100}%` }} />
            </div>
          </div>
        )}
        {phase === "ready" && (
          <div className="comfort-direction">
            <div className="mic-orb">
              {direction === "anchor" ? (
                <Mic size={45} />
              ) : direction === "low" ? (
                <ArrowDown size={45} />
              ) : (
                <ArrowUp size={45} />
              )}
            </div>
            {previous !== null && (
              <p>
                Last comfortable point: around{" "}
                <strong>{noteName(previous)}</strong>
              </p>
            )}
            <p>
              {atEdge
                ? "You have reached the supported edge of the app. Keep this comfortable limit."
                : "A small step is enough. You can finish this direction at any time."}
            </p>
            {!atEdge && (
              <button
                className="text-button"
                onClick={guide}
                disabled={playing}
              >
                <Play size={16} />{" "}
                {playing ? "Playing guide…" : "Hear a gentle guide"}
              </button>
            )}
            <small>
              The guide is optional. Your own sung pitch is what we measure.
            </small>
          </div>
        )}
        {phase === "confirm" && (
          <div className="comfort-candidate">
            <span>We heard your voice around</span>
            <strong>{noteName(candidate!)}</strong>
            <p>No score. Tell us how it felt.</p>
          </div>
        )}
        {phase === "review" && (
          <>
            <div className="range-result">
              <div>
                <span>Comfortable low</span>
                <strong>{noteName(low!)}</strong>
              </div>
              <span>–</span>
              <div>
                <span>Comfortable high</span>
                <strong>{noteName(high!)}</strong>
              </div>
            </div>
            {training && (
              <div className="comfort-training">
                <span>Your training range</span>
                <strong>
                  {noteName(training.low)}–{noteName(training.high)}
                </strong>
                <p>
                  {high! - low! >= 3
                    ? "A semitone of space at each edge, rounded inward."
                    : "A compact range for now. Wider exercises will wait."}
                </p>
              </div>
            )}
            <p className="metrics-caption">
              We will occasionally offer a small, optional range check. Nothing
              expands without your comfort confirmation.
            </p>
            {problem && (
              <div className="notice" role="alert">
                {problem}
              </div>
            )}
          </>
        )}
        <MicrophoneStatus name={microphone} />
        {phase === "ready" && direction === "anchor" && <MicrophoneGuide />}
        {error && (
          <div className="notice" role="alert">
            {error}
          </div>
        )}
      </main>
      <footer className="lesson-footer">
        {busy ? (
          <button className="secondary full" onClick={() => stop()}>
            <Square size={16} /> Stop measurement
          </button>
        ) : phase === "confirm" ? (
          <>
            <button className="primary full" onClick={comfortable}>
              <Check size={18} /> Yes, comfortable
            </button>
            <button className="secondary full" onClick={finishDirection}>
              {direction === "anchor"
                ? "Not comfortable — start again"
                : "Not comfortable — keep my limit"}
            </button>
            <button
              className="text-button"
              onClick={() => {
                setCandidate(null);
                setPhase("ready");
              }}
            >
              Try this measurement again
            </button>
          </>
        ) : phase === "review" ? (
          <>
            <button
              className="primary full"
              disabled={!training}
              onClick={apply}
            >
              <Check size={18} /> Use training range
            </button>
            <button className="text-button" onClick={restart}>
              <RotateCcw size={16} /> Measure again
            </button>
          </>
        ) : (
          <>
            {!atEdge && (
              <button
                className="primary full"
                disabled={playing}
                onClick={measure}
              >
                <Mic size={18} />{" "}
                {direction === "anchor"
                  ? "Find my starting note"
                  : direction === "low"
                    ? "Try a little lower"
                    : "Try a little higher"}
              </button>
            )}
            {direction !== "anchor" && (
              <button
                className="secondary full"
                disabled={playing}
                onClick={finishDirection}
              >
                {side
                  ? "Keep my current range"
                  : direction === "low"
                    ? "That’s my low limit"
                    : "That’s my high limit"}
              </button>
            )}
          </>
        )}
        <p>
          Your saved range changes only when you choose “Use training range”.
        </p>
      </footer>
    </div>
  );
}
