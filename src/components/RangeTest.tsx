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
} from "lucide-react";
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
          "Målingen blev afbrudt, fordi appen kom i baggrunden. Prøv igen, mens appen er åben.",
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
      setError("Registeret kunne ikke gemmes på enheden. Prøv igen.");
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
          aria-label="Afslut registertest"
        >
          <X size={25} />
        </button>
        <div className="lesson-progress">
          <div className="lesson-meta">
            <span>Find dit stemmeregister</span>
            <span>
              {review ? "Dit resultat" : `${isLow ? 1 : 2} af 2 toner`}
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
              ? "DIT MÅLTE REGISTER"
              : isLow
                ? "DIN DYBE TONE"
                : "DIN LYSE TONE"}
          </span>
          <h1 ref={heading} tabIndex={-1}>
            {review
              ? "Her ligger din stemme"
              : isLow
                ? "Hvor dybt synger du?"
                : "Og hvor lyst?"}
          </h1>
          <p>
            {review
              ? "Vi bruger de to toner, du holdt stabilt. Vælg kun et register, der føles behageligt."
              : `Find din ${isLow ? "laveste" : "højeste"} behagelige tone. Hold en rolig “ah” i fire sekunder uden at presse stemmen.`}
          </p>
        </div>
        {phase === "ready" || phase === "permission" ? (
          <div className="ready-stage">
            <div className="mic-orb">
              {isLow ? <ArrowDown size={55} /> : <ArrowUp size={55} />}
            </div>
            {low !== null && (
              <span className="pill">
                <Check size={15} /> Dyb tone: {noteName(low)}
              </span>
            )}
            <div className="ready-tip">
              <Headphones size={27} />
              <div>
                <strong>Find et roligt sted</strong>
                <p>
                  Bliv på én tone. Vi tæller ned fra tre, før målingen starter.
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
              <Mic size={15} /> Gør din {isLow ? "dybe" : "lyse"} tone klar
            </span>
          </div>
        )}
        {phase === "recording" && (
          <div className="range-recording">
            <div className="live-pitch">
              <span>DIN STEMME LIGE NU</span>
              <strong>{note}</strong>
              <p>
                {frame?.hz ? "Hold tonen roligt …" : "Syng en tydelig “ah” …"}
              </p>
            </div>
            <div className="range-wave">
              <Mic size={48} />
            </div>
            <div
              className="time-progress"
              role="progressbar"
              aria-label="Registermålingens tid"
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
              sek. tilbage
            </p>
          </div>
        )}
        {review && (
          <>
            <div className="range-result">
              <div>
                <ArrowDown size={22} />
                <span>Din dybe tone</span>
                <strong>{noteName(low!)}</strong>
              </div>
              <span>–</span>
              <div>
                <ArrowUp size={22} />
                <span>Din lyse tone</span>
                <strong>{noteName(high!)}</strong>
              </div>
            </div>
            <p className="metrics-caption">
              To korte målinger af dit behagelige register.
              <br />
              Du kan altid justere tonerne i Indstillinger.
            </p>
            <button
              className="secondary full"
              onClick={playing ? stop : preview}
            >
              {playing ? (
                <>
                  <Square size={16} /> Stop klavertoner
                </>
              ) : (
                <>
                  <Play size={16} /> Hør de to toner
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
              <Check size={18} /> Brug dette register
            </button>
            <button className="text-button" onClick={retry}>
              <RotateCcw size={16} /> Mål igen
            </button>
          </>
        ) : busy ? (
          <button className="secondary full" onClick={stop}>
            <Square size={16} /> Stop målingen
          </button>
        ) : (
          <button className="primary full" onClick={measure}>
            <Mic size={18} />{" "}
            {isLow ? "Mål min dybe tone" : "Mål min lyse tone"}
          </button>
        )}
        <p>Målingen ændrer først dit register, når du vælger det.</p>
      </footer>
    </div>
  );
}
