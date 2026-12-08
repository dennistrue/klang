import { useEffect, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Check,
  Headphones,
  Mic,
  Play,
  RotateCcw,
  Square,
  X,
} from "./Icons";
import { AudioEngine, audioError } from "../core/audio";
import { hzToMidi, noteName } from "../core/exercises";
import type { VoiceRange } from "../core/exercises";
import {
  measureRangeTone,
  RANGE_CAPTURE_SECONDS,
  rangeProblem,
} from "../core/range";
import type { PitchFrame } from "../core/scoring";
import { useMonitoring } from "../hooks/useMonitoring";
import { useMicrophone } from "../hooks/useMicrophone";
import { MicrophoneStatus, MicrophoneGuide } from "./MicrophoneInfo";
import { saveRange } from "../core/storage";
type Phase = "ready" | "permission" | "countdown" | "recording" | "review";
export function RangeTest({
  onExit,
  onApply,
}: {
  onExit: () => void;
  onApply: (range: VoiceRange) => void;
}) {
  const [engine] = useState(() => new AudioEngine()),
    [phase, setPhase] = useState<Phase>("ready"),
    [step, setStep] = useState<"low" | "high">("low");
  const [low, setLow] = useState<number | null>(null),
    [high, setHigh] = useState<number | null>(null),
    [count, setCount] = useState(3),
    [frame, setFrame] = useState<PitchFrame | null>(null),
    [error, setError] = useState(""),
    [playing, setPlaying] = useState(false);
  const monitoring = useMonitoring();
  const microphone = useMicrophone(engine);
  useEffect(() => {
    engine.setMonitoring(monitoring.enabled ? monitoring.level : 0);
  }, [engine, monitoring.enabled, monitoring.level]);
  const heading = useRef<HTMLHeadingElement>(null),
    busy =
      phase === "permission" || phase === "countdown" || phase === "recording";
  useEffect(() => () => engine.close(), [engine]);
  useEffect(() => {
    window.scrollTo(0, 0);
    heading.current?.focus({ preventScroll: true });
  }, [step, phase === "review"]);
  useEffect(() => {
    const hidden = () => {
      if (document.hidden && (busy || playing)) {
        engine.stop();
        setPlaying(false);
        if (busy) setPhase("ready");
        setError(
          "Measurement stopped because the app went into the background. Try again with the app open.",
        );
      }
    };
    document.addEventListener("visibilitychange", hidden);
    return () => document.removeEventListener("visibilitychange", hidden);
  }, [busy, playing, engine]);
  function fail(message: string) {
    engine.stop();
    setPlaying(false);
    setError(message);
    if (phase !== "review") setPhase("ready");
  }
  function stop() {
    engine.stop();
    setFrame(null);
    setPlaying(false);
    if (phase !== "review") setPhase("ready");
  }
  async function measure() {
    setError("");
    setFrame(null);
    setPhase("permission");
    try {
      await engine.sing(
        [{ midi: 60, start: 0, duration: RANGE_CAPTURE_SECONDS }],
        (n) => {
          setCount(n);
          setPhase(n ? "countdown" : "recording");
        },
        setFrame,
        (frames) => {
          try {
            const reading = measureRangeTone(frames);
            if (step === "low") {
              setLow(reading.midi);
              setStep("high");
              setPhase("ready");
            } else {
              setHigh(reading.midi);
              setPhase("review");
            }
            setFrame(null);
          } catch (e) {
            setError((e as Error).message);
            setPhase("ready");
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
  async function preview() {
    setError("");
    setPlaying(true);
    try {
      await engine.reference(
        [
          { midi: low!, start: 0, duration: 1.5 },
          { midi: high!, start: 1.5, duration: 1.5 },
        ],
        () => {},
        () => setPlaying(false),
        fail,
      );
    } catch (e) {
      fail(audioError(e));
    }
  }
  function retry() {
    engine.stop();
    setPlaying(false);
    setPhase("ready");
    setStep("low");
    setLow(null);
    setHigh(null);
    setFrame(null);
    setError("");
  }
  function apply() {
    const range = { low: low!, high: high! };
    try {
      saveRange(range);
      engine.stop();
      onApply(range);
    } catch {
      setError("Your range could not be saved on this device. Try again.");
    }
  }
  const problem = low !== null && high !== null ? rangeProblem(low, high) : "";
  const isLow = step === "low",
    review = phase === "review",
    note = frame?.hz ? noteName(hzToMidi(frame.hz)) : "—";
  return (
    <div className="lesson range-test">
      <header className="lesson-header">
        <button
          className="icon-button"
          onClick={onExit}
          aria-label="Exit range test"
        >
          <X size={25} />
        </button>
        <div className="lesson-progress">
          <div className="lesson-meta">
            <span>Find your vocal range</span>
            <span>
              {review ? "Your result" : `${isLow ? 1 : 2} of 2 notes`}
            </span>
          </div>
          <div className="step-track">
            <span className="filled" />
            <span className={!isLow || review ? "filled" : ""} />
          </div>
        </div>
      </header>
      <main className="lesson-main">
        <div className="lesson-heading">
          <span className="eyebrow">
            {review
              ? "YOUR MEASURED RANGE"
              : isLow
                ? "YOUR LOW NOTE"
                : "YOUR HIGH NOTE"}
          </span>
          <h1 ref={heading} tabIndex={-1}>
            {review
              ? "Here’s where your voice lives"
              : isLow
                ? "How low can you comfortably sing?"
                : "And how high?"}
          </h1>
          <p>
            {review
              ? "We use the two notes you held steadily. Only choose a range that feels comfortable."
              : `Find your ${isLow ? "lowest" : "highest"} comfortable note. Hold a relaxed “ah” for four seconds without straining.`}
          </p>
        </div>
        {phase === "ready" || phase === "permission" ? (
          <div className="ready-stage">
            <div className="mic-orb">
              {isLow ? <ArrowDown size={55} /> : <ArrowUp size={55} />}
            </div>
            {low !== null && (
              <span className="pill">
                <Check size={15} /> Low note: {noteName(low)}
              </span>
            )}
            <div className="ready-tip">
              <Headphones size={27} />
              <div>
                <strong>Find a quiet spot</strong>
                <p>
                  Stay on one note. We count down from three before measuring.
                </p>
              </div>
            </div>
          </div>
        ) : null}
        {phase === "countdown" && (
          <div className="countdown-stage">
            <div className="countdown" role="status" aria-live="assertive">
              <strong key={count}>{count}</strong>
            </div>
            <span className="pill">
              <Mic size={15} /> Get your {isLow ? "low" : "high"} note ready
            </span>
          </div>
        )}
        {phase === "recording" && (
          <div className="range-recording">
            <div className="live-pitch">
              <span>YOUR VOICE RIGHT NOW</span>
              <strong>{note}</strong>
              <p>
                {frame?.hz ? "Hold the note steadily …" : "Sing a clear “ah” …"}
              </p>
            </div>
            <div className="range-wave">
              <Mic size={48} />
            </div>
            <div
              className="time-progress"
              role="progressbar"
              aria-label="Range measurement time"
              aria-valuemin={0}
              aria-valuemax={RANGE_CAPTURE_SECONDS}
              aria-valuenow={frame?.time || 0}
            >
              <span
                style={{
                  width: `${((frame?.time || 0) / RANGE_CAPTURE_SECONDS) * 100}%`,
                }}
              />
            </div>
            <p className="metrics-caption">
              {Math.max(0, RANGE_CAPTURE_SECONDS - (frame?.time || 0)).toFixed(
                1,
              )}{" "}
              seconds left
            </p>
          </div>
        )}
        {review && (
          <>
            <div className="range-result">
              <div>
                <ArrowDown size={22} />
                <span>Your low note</span>
                <strong>{noteName(low!)}</strong>
              </div>
              <span>–</span>
              <div>
                <ArrowUp size={22} />
                <span>Your high note</span>
                <strong>{noteName(high!)}</strong>
              </div>
            </div>
            <p className="metrics-caption">
              Two short measurements of your comfortable range.
              <br />
              You can always adjust the notes in Settings.
            </p>
            <button
              className="secondary full"
              onClick={playing ? stop : preview}
            >
              {playing ? (
                <>
                  <Square size={16} /> Stop piano notes
                </>
              ) : (
                <>
                  <Play size={16} /> Hear both notes
                </>
              )}
            </button>
            {problem && (
              <div className="notice" role="alert">
                {problem}
              </div>
            )}
          </>
        )}
        <MicrophoneStatus name={microphone} />
        {phase === "ready" && <MicrophoneGuide />}
        {error && (
          <div className="notice" role="alert">
            {error}
          </div>
        )}
      </main>
      <footer className="lesson-footer">
        {review ? (
          <>
            <button
              className="primary full"
              disabled={!!problem || playing}
              onClick={apply}
            >
              <Check size={18} /> Use this range
            </button>
            <button className="text-button" onClick={retry}>
              <RotateCcw size={16} /> Measure again
            </button>
          </>
        ) : busy ? (
          <button className="secondary full" onClick={stop}>
            <Square size={16} /> Stop measurement
          </button>
        ) : (
          <button className="primary full" onClick={measure}>
            <Mic size={18} />{" "}
            {isLow ? "Measure my low note" : "Measure my high note"}
          </button>
        )}
        <p>This test changes your range only when you choose to use it.</p>
      </footer>
    </div>
  );
}
