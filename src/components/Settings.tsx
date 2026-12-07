import { useEffect, useState } from "react";
import { Check, Download, Smartphone, Trash2, ShieldCheck } from "lucide-react";
import { RANGE_PRESETS, noteName } from "../core/exercises";
import type { VoiceRange } from "../core/exercises";
import { saveRange, clearHistory, exportHistory } from "../core/storage";
import { AudioEngine, audioError } from "../core/audio";
import { useMicrophone } from "../hooks/useMicrophone";
import { MicrophoneStatus, MicrophoneGuide } from "./MicrophoneInfo";
import { MonitoringControls } from "./MonitoringControls";
import { loadVolume, saveVolume } from "../core/audioSettings";
import { useAudioSync } from "../hooks/useAudioSync";
import { saveSync } from "../core/sync";
export function Settings({
  range,
  onRange,
  onClear,
}: {
  range: VoiceRange;
  onRange: (r: VoiceRange) => void;
  onClear: () => void;
}) {
  const [error, setError] = useState(""),
    [confirm, setConfirm] = useState(false),
    [notice, setNotice] = useState("");
  const [volume, setVolume] = useState(loadVolume),
    [previewing, setPreviewing] = useState(false);
  const [audio] = useState(() => new AudioEngine());
  const sync = useAudioSync();
  const microphone = useMicrophone(audio);
  const [checking, setChecking] = useState<"idle" | "loading" | "running">(
    "idle",
  );
  const [input, setInput] = useState<{ rms: number; peak: number } | null>(
    null,
  );
  const [microphoneError, setMicrophoneError] = useState("");
  const [checkFinished, setCheckFinished] = useState(false);
  useEffect(() => {
    const hidden = () => {
      if (document.hidden) {
        audio.stop();
        setChecking("idle");
        setPreviewing(false);
        setInput(null);
      }
    };
    document.addEventListener("visibilitychange", hidden);
    return () => document.removeEventListener("visibilitychange", hidden);
  }, [audio]);
  async function checkMicrophone() {
    if (checking !== "idle") {
      audio.stop();
      setChecking("idle");
      setInput(null);
      return;
    }
    audio.stop();
    setPreviewing(false);
    setMicrophoneError("");
    setCheckFinished(false);
    setInput(null);
    setChecking("loading");
    const fail = (message: string) => {
      audio.stop();
      setChecking("idle");
      setInput(null);
      setMicrophoneError(message);
    };
    try {
      await audio.checkMicrophone(
        (rms, peak) => setInput({ rms, peak }),
        () => setChecking("running"),
        () => {
          setChecking("idle");
          setInput(null);
          setCheckFinished(true);
        },
        fail,
      );
    } catch (e) {
      fail(audioError(e));
    }
  }
  useEffect(() => () => audio.close(), [audio]);
  async function preview() {
    setChecking("idle");
    setInput(null);
    if (previewing) {
      audio.stop();
      setPreviewing(false);
      return;
    }
    setError("");
    setPreviewing(true);
    const failed = (message: string) => {
      audio.stop();
      setPreviewing(false);
      setError(message);
    };
    try {
      await audio.reference(
        [{ midi: 60, start: 0, duration: 1.5 }],
        () => {},
        () => setPreviewing(false),
        failed,
      );
    } catch (e) {
      failed(audioError(e));
    }
  }
  function update(low: number, high: number) {
    if (high - low < 7) {
      setError(
        "Vælg mindst 7 halvtoner, så alle øvelser kan være i dit register.",
      );
      return;
    }
    setError("");
    onRange({ low, high });
    try {
      saveRange({ low, high });
      setNotice("Dit register er gemt.");
    } catch {
      setError("Registeret bruges nu, men kunne ikke gemmes på enheden.");
    }
  }
  return (
    <section className="settings-page page-enter">
      <div className="page-heading">
        <div>
          <h1>Indstillinger</h1>
        </div>
      </div>
      <div className="settings-section-label">Din stemme</div>
      <a className="range-test-entry" href="#registertest">
        <span>
          <strong>Find dit stemmeregister</strong>
          <span>To korte stemmeprøver. Et register, der passer til dig.</span>
        </span>
        <span className="range-test-entry-action">Start test</span>
      </a>
      <section className="settings-card">
        <h2>Dit stemmeregister</h2>
        <p>
          Vælg toner, du kan synge behageligt. Vi tilpasser alle øvelser til
          dig.
        </p>
        <div className="presets">
          {RANGE_PRESETS.map((r) => (
            <button
              key={r.name}
              aria-pressed={range.low === r.low && range.high === r.high}
              onClick={() => update(r.low, r.high)}
            >
              <span>
                {r.name}
                {range.low === r.low && range.high === r.high && (
                  <Check size={15} />
                )}
              </span>
              <small>
                {noteName(r.low)}–{noteName(r.high)}
              </small>
            </button>
          ))}
        </div>
        <div className="range-inputs">
          <label>
            Laveste tone
            <select
              value={range.low}
              onChange={(e) => update(Number(e.target.value), range.high)}
            >
              {Array.from({ length: 42 }, (_, i) => i + 36).map((n) => (
                <option key={n} value={n}>
                  {noteName(n)}
                </option>
              ))}
            </select>
          </label>
          <span>–</span>
          <label>
            Højeste tone
            <select
              value={range.high}
              onChange={(e) => update(range.low, Number(e.target.value))}
            >
              {Array.from({ length: 42 }, (_, i) => i + 43).map((n) => (
                <option key={n} value={n}>
                  {noteName(n)}
                </option>
              ))}
            </select>
          </label>
        </div>
        {error && (
          <div className="notice" role="alert">
            {error}
          </div>
        )}
        <p className="save-notice" role="status">
          {notice}
        </p>
        <p className="small muted">
          Nye toner får deres egen udviklingskurve. Dine tidligere resultater
          bevares.
        </p>
      </section>
      <div className="settings-section-label">Lyd & hovedtelefoner</div>
      <section className="settings-card audio-settings">
        <h2>Lyd og hovedtelefoner</h2>
        <label htmlFor="reference-volume">
          Afspilningsstyrke <strong>{Math.round(volume * 100)} %</strong>
        </label>
        <input
          id="reference-volume"
          type="range"
          min="10"
          max="100"
          value={Math.round(volume * 100)}
          onChange={(event) => {
            const value = Number(event.target.value) / 100;
            setVolume(value);
            try {
              saveVolume(value);
            } catch {
              setError("Lydstyrken kunne ikke gemmes på enheden.");
            }
          }}
        />
        <button className="secondary" onClick={preview}>
          {previewing ? "Stop lydtest" : "Test klaverlyd"}
        </button>
        <details className="help-details">
          <summary>Hjælp til lydudgangen</summary>
          <div>
            <p>
              Brug også telefonens lydknapper. På iPhone vælger du højttaler
              eller hovedtelefoner i Kontrolcentrets lydudgang. Bluetooth kan
              give forsinkelse; kabel giver ofte mere præcis timing. Kalibrér
              lydsynk med netop de hovedtelefoner, du bruger.
            </p>
          </div>
        </details>
      </section>
      <section className="settings-card microphone-card">
        <h2>Din mikrofon</h2>
        <p>
          Stil telefonen ca. 20–30 cm fra munden, lidt til siden. Hold bunden
          fri, og syng i et roligt rum med normal styrke.
        </p>
        <div className="microphone-check">
          <button className="secondary" onClick={checkMicrophone}>
            {checking === "loading"
              ? "Annullér mikrofontest"
              : checking === "running"
                ? "Stop mikrofontest"
                : "Test mikrofon"}
          </button>
          <span className="small muted">
            10 sekunder · ingen optagelse gemmes
          </span>
          <MicrophoneStatus name={microphone} />
          {checking === "loading" && (
            <p role="status">Venter på mikrofonadgang…</p>
          )}
          {checking === "running" && (
            <div className="microphone-reading">
              <meter
                aria-label="Mikrofonens lydniveau"
                min={0}
                max={1}
                value={
                  input
                    ? Math.max(
                        0,
                        Math.min(
                          1,
                          (20 * Math.log10(Math.max(input.rms, 0.00001)) + 60) /
                            60,
                        ),
                      )
                    : 0
                }
              />
              <p role="status">
                {input && input.peak >= 0.98
                  ? "Lyden overstyrer. Syng lidt svagere, eller flyt mikrofonen længere væk."
                  : input && input.rms >= 0.008
                    ? "Der kommer lyd ind. Syng en behagelig tone, og se måleren reagere."
                    : "Syng en behagelig tone. Der kommer meget lidt lyd ind lige nu."}
              </p>
            </div>
          )}
          {checkFinished && (
            <p role="status">Testen er afsluttet. Mikrofonen er slukket.</p>
          )}
          {microphoneError && (
            <p className="notice" role="alert">
              {microphoneError}
            </p>
          )}
        </div>
        <MicrophoneGuide />
      </section>
      <section className="settings-card">
        <MonitoringControls />
      </section>
      <section className="settings-card">
        <h2>Synk lyd og pitch</h2>
        <p>
          Justér klaveret og skærmen, og mål mikrofonforsinkelsen. Lytning og
          sang kalibreres hver for sig.
        </p>
        {sync.id && (
          <p className="sync-summary">
            {sync.enabled ? "Kalibrering aktiv" : "Kalibrering slået fra"} ·
            Lytning {sync.playbackMs} ms · Sang {sync.captureOutputMs} ms ·
            Mikrofon {sync.inputMeasured ? `${sync.inputMs} ms` : "ikke målt"}
          </p>
        )}
        <a className="secondary" href="#synk">
          {sync.id ? "Kalibrér igen" : "Kalibrér hovedtelefoner"}
        </a>
        {sync.id && (
          <button
            className="text-button"
            onClick={() => {
              try {
                saveSync({ ...sync, enabled: !sync.enabled });
              } catch {
                setError("Lydsynk kunne ikke gemmes.");
              }
            }}
          >
            {sync.enabled ? "Slå kalibrering fra" : "Brug gemt kalibrering"}
          </button>
        )}
        <details className="help-details">
          <summary>Hvornår skal jeg kalibrere igen?</summary>
          <div>
            <p>
              Brug kun en gemt kalibrering med samme lydudstyr. Ved registreret
              skift af lydudstyr slås den fra. Justeringen kan ikke fjerne
              forsinket medhør.
            </p>
          </div>
        </details>
      </section>
      <div className="settings-section-label">App & data</div>
      <section className="settings-card">
        <div className="settings-title">
          <Smartphone size={22} />
          <h2>Klang på din hjemmeskærm</h2>
        </div>
        <p>
          Åbn Klang i Safari på din iPhone. Tryk på Del, og vælg “Føj til
          hjemmeskærm”. Efter første indlæsning kan du også træne uden internet.
          Nye versioner vises som “Opdater appen”, når du er tilbage i menuen.
        </p>
      </section>
      <section className="settings-card">
        <div className="settings-title">
          <ShieldCheck size={22} />
          <h2>Din historik bliver hos dig</h2>
        </div>
        <p>
          Resultater og niveauernes fremdrift gemmes kun i denne browser. Din
          sang optages midlertidigt, så du kan høre forsøget igen. Lyden sendes
          ikke nogen steder og slettes, når du går videre eller lukker øvelsen.
          Eksportér dine resultater, før du rydder browserdata eller skifter
          enhed.
        </p>
        <button
          className="secondary"
          onClick={() => {
            try {
              exportHistory();
            } catch {
              setError("Kunne ikke eksportere data.");
            }
          }}
        >
          <Download size={18} /> Eksportér historik
        </button>
        {confirm ? (
          <div
            className="clear-confirm"
            role="group"
            aria-label="Bekræft sletning"
          >
            <p>
              Slet alle gemte forsøg og niveauernes fremdrift? Det kan ikke
              fortrydes.
            </p>
            <div>
              <button
                className="danger"
                onClick={() => {
                  try {
                    clearHistory();
                    onClear();
                    setConfirm(false);
                    setNotice("Historikken er slettet.");
                  } catch {
                    setError("Historikken kunne ikke slettes.");
                  }
                }}
              >
                Ja, slet historik
              </button>
              <button className="secondary" onClick={() => setConfirm(false)}>
                Behold historik
              </button>
            </div>
          </div>
        ) : (
          <button
            className="text-button delete"
            onClick={() => setConfirm(true)}
          >
            <Trash2 size={16} /> Slet historik
          </button>
        )}
      </section>
      <p className="audio-credit">
        Klavertoner:{" "}
        <a
          href="https://github.com/Tonejs/audio/tree/master/salamander"
          target="_blank"
          rel="noreferrer"
        >
          Salamander Grand Piano
        </a>{" "}
        af Alexander Holm ·{" "}
        <a
          href="https://creativecommons.org/licenses/by/3.0/"
          target="_blank"
          rel="noreferrer"
        >
          CC BY 3.0
        </a>
        . Tilpasset stemning, lydstyrke og udklingning.
      </p>
    </section>
  );
}
