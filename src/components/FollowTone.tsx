import { useEffect, useRef, useState } from "react";
import { ArrowRight, Headphones, Mic, Play, Square, X } from "lucide-react";
import { AudioEngine, audioError } from "../core/audio";
import { centsBetween, EXERCISES, hzToMidi, noteName } from "../core/exercises";
import type { VoiceRange } from "../core/exercises";
import type { PitchFrame } from "../core/scoring";
import { makeVariants } from "../core/rounds";
import { useMonitoring } from "../hooks/useMonitoring";
import { useMicrophone } from "../hooks/useMicrophone";
import { MicrophoneStatus, MicrophoneGuide } from "./MicrophoneInfo";
import { MonitoringControls } from "./MonitoringControls";
export function FollowTone({
  range,
  onExit,
  onNext,
}: {
  range: VoiceRange;
  onExit: () => void;
  onNext: () => void;
}) {
  const [engine] = useState(() => new AudioEngine()),
    [index, setIndex] = useState(2);
  const [phase, setPhase] = useState<"ready" | "loading" | "running">("ready");
  const [frame, setFrame] = useState<PitchFrame | null>(null),
    [error, setError] = useState("");
  const [changing, setChanging] = useState(false);
  const microphone = useMicrophone(engine);
  const monitoring = useMonitoring(),
    heading = useRef<HTMLHeadingElement>(null);
  const tones = makeVariants(EXERCISES[0], range)
      .map((v) => v[0].midi)
      .sort((a, b) => a - b),
    midi = tones[index];
  function stop() {
    engine.stop();
    setPhase("ready");
    setFrame(null);
    setChanging(false);
  }
  useEffect(() => () => engine.close(), [engine]);
  useEffect(() => {
    heading.current?.focus();
  }, []);
  useEffect(() => {
    engine.setMonitoring(monitoring.enabled ? monitoring.level : 0);
  }, [monitoring.enabled, monitoring.level, engine]);
  useEffect(() => {
    if (!monitoring.headphones) {
      engine.stop();
      setPhase("ready");
      setFrame(null);
      setChanging(false);
    }
  }, [monitoring.headphones, engine]);
  function fail(message: string) {
    stop();
    setError(message);
  }
  async function start() {
    if (!monitoring.headphones) return;
    heading.current?.scrollIntoView({ block: "start" });
    setError("");
    setFrame(null);
    setPhase("loading");
    try {
      await engine.follow(
        midi,
        setFrame,
        () => setPhase("running"),
        fail,
        monitoring.enabled ? monitoring.level : 0,
      );
    } catch (e) {
      fail(audioError(e));
    }
  }
  async function choose(next: number) {
    if (changing || phase === "loading" || next === index) return;
    if (phase === "ready") {
      setIndex(next);
      setFrame(null);
      return;
    }
    setChanging(true);
    setError("");
    try {
      await engine.changeFollowTone(tones[next]);
      setIndex(next);
      setFrame(null);
    } catch (e) {
      fail(audioError(e));
    } finally {
      setChanging(false);
    }
  }
  const cents = frame?.hz ? centsBetween(frame.hz, midi) : null;
  const onPitch = cents !== null && Math.abs(cents) < 15;
  return (
    <div className="lesson follow-lesson">
      <header className="lesson-header">
        <button
          className="icon-button"
          onClick={onExit}
          aria-label="Afslut introøvelse"
        >
          <X size={25} />
        </button>
        <div className="lesson-progress">
          <div className="lesson-meta">
            <span>Trin 0 · Syng med tonen</span>
            <span>Dit eget tempo</span>
          </div>
          <div className="step-track">
            <span className="filled" />
          </div>
        </div>
      </header>
      <main className="lesson-main">
        <div className="lesson-heading">
          <span className="eyebrow">FIND STEMMEN, MENS DU LYTTER</span>
          <h1 ref={heading} tabIndex={-1}>
            Syng med tonen
          </h1>
          <p>
            Klavertonen bliver ved. Syng en rolig “ah”, og lad stemmen finde hen
            til den. Du bestemmer selv, hvornår du er klar til næste tone.
          </p>
        </div>
        <section
          className={`follow-tuner ${onPitch ? "on-pitch" : ""}`}
          aria-label="Din pitch i forhold til klavertonen"
        >
          <div className="follow-notes">
            <div>
              <Headphones size={20} />
              <span>KLAVERET</span>
              <strong>{noteName(midi)}</strong>
            </div>
            <div>
              <Mic size={20} />
              <span>DIN STEMME</span>
              <strong>{frame?.hz ? noteName(hzToMidi(frame.hz)) : "—"}</strong>
            </div>
          </div>
          <div
            className="tuning-track"
            role="img"
            aria-label={
              cents === null
                ? "Ingen stemme registreret"
                : `${Math.round(cents)} cents fra måltonen`
            }
          >
            <div className="tuning-zone" />
            <div className="tuning-center" />
            {cents !== null && (
              <span
                className="tuning-dot"
                style={{
                  left: `${50 + Math.max(-100, Math.min(100, cents)) * 0.45}%`,
                }}
              />
            )}
          </div>
          <div className="tuning-labels">
            <span>For lavt</span>
            <span>På tonen</span>
            <span>For højt</span>
          </div>
          <p className="follow-direction">
            {phase === "ready"
              ? "Lyt, syng og justér i ro og mag"
              : phase === "loading"
                ? "Gør mikrofonen og klaveret klar …"
                : cents === null
                  ? "Syng en tydelig “ah”"
                  : onPitch
                    ? "Der er den. Bliv her lidt."
                    : cents > 0
                      ? "Prøv at synge lidt dybere"
                      : "Prøv at synge lidt lysere"}
          </p>
          <div className="follow-tone-picker" aria-label="Vælg klavertone">
            {tones.map((tone, i) => (
              <button
                key={tone}
                aria-label={`Vælg tonen ${noteName(tone)}`}
                aria-pressed={i === index}
                disabled={changing || phase === "loading"}
                onClick={() => choose(i)}
              >
                {noteName(tone)}
              </button>
            ))}
          </div>
          <div className="follow-actions">
            {phase === "ready" ? (
              <button
                className="primary full"
                disabled={!monitoring.headphones}
                onClick={start}
              >
                <Play size={18} /> Start og syng med
              </button>
            ) : (
              <button className="secondary full" onClick={stop}>
                <Square size={18} /> Stop tonen
              </button>
            )}
          </div>
        </section>
        <MicrophoneStatus name={microphone} />
        <div className="follow-info">
          <Headphones size={20} />
          <p>
            Brug hovedtelefoner, så mikrofonen hører din stemme og ikke
            klaveret. Dette er fri øvelse uden score eller lagring.
          </p>
        </div>
        <MonitoringControls compact />
        <MicrophoneGuide />
        {error && (
          <div className="notice" role="alert">
            {error}
          </div>
        )}
      </main>
      <footer className="lesson-footer">
        <button className="text-button" onClick={onNext}>
          Klar til at finde tonen selv <ArrowRight size={17} />
        </button>
      </footer>
    </div>
  );
}
