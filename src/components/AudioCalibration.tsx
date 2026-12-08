import { useEffect, useRef, useState } from "react";
import { ArrowRight, Check, Headphones, Play, Square, X } from "./Icons";
import { AudioEngine, audioError } from "../core/audio";
import { inputDelay } from "../core/calibration";
import type { DelayMeasurement } from "../core/calibration";
import { useMicrophone } from "../hooks/useMicrophone";
import { MicrophoneStatus } from "./MicrophoneInfo";
import { loadSync, saveSync } from "../core/sync";

export function AudioCalibration({ onExit }: { onExit: () => void }) {
  const [engine] = useState(() => new AudioEngine());
  const activeMicrophone = useMicrophone(engine);
  const [draft, setDraft] = useState(loadSync),
    [step, setStep] = useState(0),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const [phase, setPhase] = useState(1),
    [level, setLevel] = useState(0);
  const [progress, setProgress] = useState(0),
    [measurement, setMeasurement] = useState<DelayMeasurement | null>(null);
  const latest = useRef(draft);
  latest.current = draft;
  useEffect(() => () => engine.close(), [engine]);
  useEffect(() => {
    const hidden = () => {
      if (document.hidden) {
        engine.stop();
        setBusy(false);
        setLevel(0);
        setPhase(1);
      }
    };
    document.addEventListener("visibilitychange", hidden);
    return () => document.removeEventListener("visibilitychange", hidden);
  }, [engine]);
  function stop() {
    engine.stop();
    setBusy(false);
    setPhase(1);
    setLevel(0);
  }
  function fail(message: string) {
    stop();
    setError(message);
  }
  function choose(next: number) {
    stop();
    setError("");
    setStep(next);
    window.scrollTo(0, 0);
  }
  async function preview() {
    if (busy) {
      stop();
      return;
    }
    setError("");
    setBusy(true);
    try {
      await engine.syncPreview(
        step === 1,
        () =>
          step === 0
            ? latest.current.playbackMs
            : latest.current.captureOutputMs,
        (p, l) => {
          setPhase(p);
          setLevel(l);
        },
        fail,
      );
    } catch (e) {
      fail(audioError(e));
    }
  }
  async function measure() {
    setBusy(true);
    setDraft((d) => ({ ...d, inputMs: 0, inputMeasured: false }));
    setError("");
    setProgress(0);
    setMeasurement(null);
    try {
      await engine.calibrateInput(
        setProgress,
        (result) => {
          const ms = inputDelay(result, latest.current.captureOutputMs);
          setDraft((d) => ({ ...d, inputMs: ms, inputMeasured: true }));
          setMeasurement(result);
          setBusy(false);
          setProgress(1);
        },
        fail,
      );
    } catch (e) {
      fail(audioError(e));
    }
  }
  function save() {
    stop();
    try {
      saveSync({
        ...draft,
        enabled: true,
        id: crypto.randomUUID(),
        savedAt: new Date().toISOString(),
      });
      onExit();
    } catch {
      setError("The calibration could not be saved on this device. Try again.");
    }
  }
  const delay = step === 0 ? draft.playbackMs : draft.captureOutputMs;
  return (
    <div className="lesson calibration-page">
      <header className="lesson-header">
        <button
          className="icon-button"
          onClick={onExit}
          aria-label="Exit calibration"
        >
          <X size={25} />
        </button>
        <div className="lesson-progress">
          <div className="lesson-meta">
            <span>Audio sync</span>
            <span>Step {step + 1} of 3</span>
          </div>
          <div className="step-track">
            {[0, 1, 2].map((n) => (
              <span
                key={n}
                className={n === step ? "current" : n < step ? "filled" : ""}
              />
            ))}
          </div>
        </div>
      </header>
      <main className="lesson-main">
        <div className="lesson-heading">
          <h1>
            {step === 0
              ? "Bring light and sound together"
              : step === 1
                ? "Check with the microphone on"
                : "Measure microphone delay"}
          </h1>
          <p>
            {step === 0
              ? "Connect the headphones you will use for practice. Adjust until the flash and test sound feel simultaneous."
              : step === 1
                ? "Bluetooth may switch audio profiles when you sing. Adjust again with the microphone open. Voice monitoring is off during this test."
                : "Take off your headphones and hold one earpiece close to the active microphone. The app plays five short sounds and measures when they return."}
          </p>
        </div>
        {step < 2 ? (
          <>
            <div
              className={`sync-pulse ${busy && phase < 0.08 ? "flash" : ""}`}
              aria-label="Visual sync pulse"
            >
              <Headphones size={38} />
              <span>
                {busy && phase < 0.08
                  ? "NOW"
                  : busy
                    ? "Listen and watch"
                    : "Start audio test"}
              </span>
            </div>
            <button className="primary full" onClick={preview}>
              {busy ? <Square size={18} /> : <Play size={18} />}{" "}
              {busy ? "Stop audio test" : "Start audio test"}
            </button>
            <label className="sync-slider">
              {step === 0 ? "Listening delay" : "Singing delay"}
              <strong>{delay} ms</strong>
              <input
                type="range"
                min="0"
                max="1000"
                step="10"
                value={delay}
                onChange={(e) => {
                  const value = Number(e.target.value);
                  setDraft((d) =>
                    step === 0
                      ? { ...d, playbackMs: value }
                      : {
                          ...d,
                          captureOutputMs: value,
                          inputMs: 0,
                          inputMeasured: false,
                        },
                  );
                  if (step === 1) setMeasurement(null);
                }}
              />
            </label>
            <p className="sync-help">
              Does the light flash before the sound? Increase the value. Does it
              flash after? Decrease it. This adjusts the display, not your
              headphones’ physical delay.
            </p>
            {step === 1 && (
              <div className="sync-mic">
                <span>
                  Active microphone:{" "}
                  {activeMicrophone || "Shown when the test starts"}
                </span>
                <meter
                  aria-label="Microphone level"
                  min="0"
                  max="0.15"
                  value={level}
                />
                <p>
                  To measure the microphone in the next step, find the
                  microphone that makes the meter react. It may be on your
                  phone, cable or headset.
                </p>
              </div>
            )}
          </>
        ) : (
          <>
            <div className="sync-measure">
              <Headphones size={30} />
              <p>
                Hold the earpiece close to the microphone. Do not sing during
                the measurement. Your current singing adjustment is{" "}
                <strong>{draft.captureOutputMs} ms</strong>.
              </p>
              <button className="primary full" onClick={busy ? stop : measure}>
                {busy ? <Square size={18} /> : <Play size={18} />}{" "}
                {busy ? "Stop measurement" : "Measure with five test sounds"}
              </button>
              <progress
                aria-label="Microphone measurement"
                max="1"
                value={progress}
              />
              <MicrophoneStatus name={activeMicrophone} />
            </div>
            {draft.inputMeasured && (
              <div className="sync-result" role="status">
                <Check size={24} />
                <div>
                  <strong>Microphone: {draft.inputMs} ms</strong>
                  <p>
                    {measurement
                      ? `${measurement.pulses} clear test sounds · variation ${measurement.spreadMs} ms`
                      : "Previous microphone measurement"}
                  </p>
                </div>
              </div>
            )}
            <p className="sync-help">
              The microphone needs to hear the earpiece, and your headset must
              keep playing when you take it off. Some headsets filter out the
              test sound. If measurement fails, you can save audio sync alone;
              microphone timing will remain uncalibrated.
            </p>
          </>
        )}
        {error && (
          <div className="notice" role="alert">
            {error}
          </div>
        )}
        <p className="sync-help">
          This calibration applies to this audio setup. Check again after
          changing headphones or microphone. Voice monitoring may still feel
          delayed over Bluetooth.
        </p>
      </main>
      <footer className="lesson-footer">
        {step < 2 ? (
          <button className="primary full" onClick={() => choose(step + 1)}>
            Next step <ArrowRight size={18} />
          </button>
        ) : (
          <button className="primary full" disabled={busy} onClick={save}>
            {draft.inputMeasured ? "Save calibration" : "Save audio sync only"}
          </button>
        )}
        {step > 0 && (
          <button className="text-button" onClick={() => choose(step - 1)}>
            Back to previous step
          </button>
        )}
      </footer>
    </div>
  );
}
