import { useEffect, useRef, useState } from "react";
import { ArrowRight, Check, Headphones, Play, Square, X } from "lucide-react";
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
      setError("Kalibreringen kunne ikke gemmes på enheden. Prøv igen.");
    }
  }
  const delay = step === 0 ? draft.playbackMs : draft.captureOutputMs;
  return (
    <div className="lesson calibration-page">
      <header className="lesson-header">
        <button
          className="icon-button"
          onClick={onExit}
          aria-label="Afslut kalibrering"
        >
          <X size={25} />
        </button>
        <div className="lesson-progress">
          <div className="lesson-meta">
            <span>Lydsynk</span>
            <span>Trin {step + 1} af 3</span>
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
          <span className="eyebrow">DINE HOVEDTELEFONER. DIN TIMING.</span>
          <h1>
            {step === 0
              ? "Få lys og lyd til at mødes"
              : step === 1
                ? "Tjek med mikrofonen tændt"
                : "Mål mikrofonens forsinkelse"}
          </h1>
          <p>
            {step === 0
              ? "Tilslut de hovedtelefoner, du vil træne med. Justér, til blink og testlyd føles samtidige."
              : step === 1
                ? "Bluetooth kan skifte lydprofil under sang. Justér igen, nu med mikrofonen åben. Der er intet medhør under testen."
                : "Tag hovedtelefonerne af, og hold en ørekop tæt ved den aktive mikrofon. Appen spiller fem korte lyde og måler, hvornår de kommer tilbage."}
          </p>
        </div>
        {step < 2 ? (
          <>
            <div
              className={`sync-pulse ${busy && phase < 0.08 ? "flash" : ""}`}
              aria-label="Visuel synkpuls"
            >
              <Headphones size={38} />
              <span>
                {busy && phase < 0.08
                  ? "NU"
                  : busy
                    ? "Lyt og se"
                    : "Start lydtesten"}
              </span>
            </div>
            <button className="primary full" onClick={preview}>
              {busy ? <Square size={18} /> : <Play size={18} />}{" "}
              {busy ? "Stop lydtest" : "Start lydtest"}
            </button>
            <label className="sync-slider">
              {step === 0
                ? "Forsinkelse ved lytning"
                : "Forsinkelse under sang"}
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
              Blinker lyset før lyden? Øg tallet. Kommer lyset efter lyden? Sænk
              det. Justeringen ændrer visningen, ikke hovedtelefonernes fysiske
              forsinkelse.
            </p>
            {step === 1 && (
              <div className="sync-mic">
                <span>
                  Aktiv mikrofon:{" "}
                  {activeMicrophone || "Vises, når testen starter"}
                </span>
                <meter
                  aria-label="Mikrofonniveau"
                  min="0"
                  max="0.15"
                  value={level}
                />
                <p>
                  Hvis du vil måle mikrofonen i næste trin: find den mikrofon,
                  hvor lyd får måleren til at reagere. Det kan være i telefonen,
                  ledningen eller headsettet.
                </p>
              </div>
            )}
          </>
        ) : (
          <>
            <div className="sync-measure">
              <Headphones size={30} />
              <p>
                Hold ørekoppen tæt på mikrofonen. Syng ikke under målingen. Den
                nuværende justering under sang er{" "}
                <strong>{draft.captureOutputMs} ms</strong>.
              </p>
              <button className="primary full" onClick={busy ? stop : measure}>
                {busy ? <Square size={18} /> : <Play size={18} />}{" "}
                {busy ? "Stop måling" : "Mål med fem testlyde"}
              </button>
              <progress aria-label="Mikrofonmåling" max="1" value={progress} />
              <MicrophoneStatus name={activeMicrophone} />
            </div>
            {draft.inputMeasured && (
              <div className="sync-result" role="status">
                <Check size={24} />
                <div>
                  <strong>Mikrofon: {draft.inputMs} ms</strong>
                  <p>
                    {measurement
                      ? `${measurement.pulses} tydelige testlyde · spredning ${measurement.spreadMs} ms`
                      : "Tidligere mikrofonmåling"}
                  </p>
                </div>
              </div>
            )}
            <p className="sync-help">
              Målingen kræver, at mikrofonen kan høre ørekoppen, og at
              headsettet bliver ved med at spille, når du tager det af. Nogle
              headsets filtrerer testlyden væk. Hvis målingen ikke lykkes, kan
              du gemme lydsynk alene; mikrofontimingen er så ikke kalibreret.
            </p>
          </>
        )}
        {error && (
          <div className="notice" role="alert">
            {error}
          </div>
        )}
        <p className="sync-help">
          Kalibreringen gælder denne lydopsætning. Kontrollér igen efter skift
          af hovedtelefoner eller mikrofon. Medhør kan stadig føles forsinket
          med Bluetooth.
        </p>
      </main>
      <footer className="lesson-footer">
        {step < 2 ? (
          <button className="primary full" onClick={() => choose(step + 1)}>
            Næste trin <ArrowRight size={18} />
          </button>
        ) : (
          <button className="primary full" disabled={busy} onClick={save}>
            {draft.inputMeasured ? "Gem kalibrering" : "Gem kun lydsynk"}
          </button>
        )}
        {step > 0 && (
          <button className="text-button" onClick={() => choose(step - 1)}>
            Tilbage til forrige trin
          </button>
        )}
      </footer>
    </div>
  );
}
