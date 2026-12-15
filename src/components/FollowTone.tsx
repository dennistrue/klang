import { SupportSoundSelect } from "./SupportSoundSelect";
import { loadSupportSound } from "../core/audioSettings";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, Headphones, Mic, Play, Square, X } from "./Icons";
import { AudioEngine, audioError } from "../core/audio";
import { centsBetween, EXERCISES, hzToMidi, noteName } from "../core/exercises";
import type { VoiceRange } from "../core/exercises";
import type { PitchFrame } from "../core/scoring";
import { makeVariants } from "../core/rounds";
import { useMonitoring } from "../hooks/useMonitoring";
import { useMicrophone } from "../hooks/useMicrophone";
import { MicrophoneStatus, MicrophoneGuide } from "./MicrophoneInfo";
import { nearTarget } from "../core/pitchGoal";
import { HeadphoneCheck, MonitoringControls } from "./MonitoringControls";
export function FollowTone({
  range,
  lessonNotes,
  onExit,
  onNext,
}: {
  range: VoiceRange;
  lessonNotes?: number[];
  onExit: () => void;
  onNext: () => void;
}) {
  const [supportSound, setSupportSound] = useState(loadSupportSound);
  const [engine] = useState(() => new AudioEngine()),
    [midi, setMidi] = useState(
      () => lessonNotes?.[0] ?? Math.floor((range.low + range.high) / 2),
    );
  const [phase, setPhase] = useState<"ready" | "loading" | "running">("ready");
  const [frame, setFrame] = useState<PitchFrame | null>(null),
    [error, setError] = useState("");
  const [changing, setChanging] = useState(false);
  const microphone = useMicrophone(engine);
  const monitoring = useMonitoring(),
    heading = useRef<HTMLHeadingElement>(null);
  const tones = [
    ...new Set(
      lessonNotes ??
        (range.high - range.low < 5
          ? Array.from(
              { length: range.high - range.low + 1 },
              (_, i) => range.low + i,
            )
          : makeVariants(EXERCISES[0], range).map((v) => v[0].midi)),
    ),
  ].sort((a, b) => a - b);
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
        supportSound,
      );
    } catch (e) {
      fail(audioError(e));
    }
  }
  async function choose(next: number) {
    if (changing || phase === "loading" || next === midi) return;
    if (phase === "ready") {
      setMidi(next);
      setFrame(null);
      return;
    }
    setChanging(true);
    setError("");
    try {
      await engine.changeFollowTone(next, supportSound);
      setMidi(next);
      setFrame(null);
    } catch (e) {
      fail(audioError(e));
    } finally {
      setChanging(false);
    }
  }
  const cents = frame?.hz ? centsBetween(frame.hz, midi) : null;
  const onPitch =
    cents !== null && (lessonNotes ? nearTarget(cents) : Math.abs(cents) < 15);
  return (
    <div
      className={`lesson follow-lesson ${lessonNotes ? "lesson-warmup" : ""}`}
    >
      <header className="lesson-header">
        <button
          className="icon-button"
          onClick={onExit}
          aria-label="Exit warm-up"
        >
          <X size={25} />
        </button>
        <div className="lesson-progress">
          <div className="lesson-meta">
            <span>{lessonNotes ? "Warm-up" : "Sing along"}</span>
            <span>{lessonNotes ? "No score" : "At your own pace"}</span>
          </div>
        </div>
      </header>
      <main className="lesson-main">
        <div className="lesson-heading">
          <h1 ref={heading} tabIndex={-1}>
            Sing along
          </h1>
          <p>
            {lessonNotes
              ? `Your lesson starts on ${noteName(lessonNotes[0])}. Sing “ah” with the steady tone for as long as you like.`
              : "Listen and find the note with a relaxed “ah”."}
          </p>
        </div>
        <SupportSoundSelect
          value={supportSound}
          onChange={setSupportSound}
          disabled={phase !== "ready"}
        />
        <section
          className={`follow-tuner ${onPitch ? "on-pitch" : ""}`}
          aria-label="Your pitch compared with the support note"
        >
          <div className="follow-notes">
            <div>
              <Headphones size={20} />
              <span>{supportSound === "piano" ? "PIANO" : "SINE TONE"}</span>
              <strong>{noteName(midi)}</strong>
            </div>
            <div>
              <Mic size={20} />
              <span>YOUR VOICE</span>
              <strong>{frame?.hz ? noteName(hzToMidi(frame.hz)) : "—"}</strong>
            </div>
          </div>
          <div
            className="tuning-track"
            role="img"
            aria-label={
              cents === null
                ? "No voice detected"
                : `${Math.round(cents)} cents from the target`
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
            <span>Too low</span>
            <span>{lessonNotes ? "On target" : "In tune"}</span>
            <span>Too high</span>
          </div>
          <p className="follow-direction">
            {phase === "ready"
              ? "Listen, sing and adjust at your own pace"
              : phase === "loading"
                ? "Getting the microphone and audio ready …"
                : cents === null
                  ? "Sing a clear “ah”"
                  : onPitch
                    ? "There it is. Stay here a little."
                    : cents > 0
                      ? "Try singing a little lower"
                      : "Try singing a little higher"}
          </p>
          <div className="follow-tone-picker" aria-label="Choose a note">
            {tones.map((tone) => (
              <button
                key={tone}
                aria-label={`Choose the note ${noteName(tone)}`}
                aria-pressed={tone === midi}
                disabled={changing || phase === "loading"}
                onClick={() => choose(tone)}
              >
                {noteName(tone)}
              </button>
            ))}
          </div>
          {error && (
            <div className="notice" role="alert">
              {error}
            </div>
          )}
          <div className="follow-actions">
            <HeadphoneCheck />
            {phase === "ready" ? (
              <button
                className="primary full"
                disabled={!monitoring.headphones}
                onClick={start}
              >
                <Play size={18} /> Start singing along
              </button>
            ) : (
              <button className="secondary full" onClick={stop}>
                <Square size={18} /> Stop the note
              </button>
            )}
          </div>
        </section>
        <MicrophoneStatus name={microphone} />
        <div className="follow-info">
          <Headphones size={20} />
          <p>Use headphones to keep the support tone out of the microphone.</p>
        </div>
        <MonitoringControls compact separateHeadphones />
        <MicrophoneGuide />
      </main>
      <footer className="lesson-footer">
        <button className="text-button" onClick={onNext}>
          {lessonNotes
            ? "Back to the lesson"
            : "Ready to find the note yourself"}{" "}
          <ArrowRight size={17} />
        </button>
      </footer>
    </div>
  );
}
