import { SupportSoundSelect } from "./SupportSoundSelect";
import { loadVoiceSettings } from "../core/voiceRange";
import { useEffect, useRef, useState } from "react";
import {
  ChartNoAxesCombined,
  Check,
  Download,
  Smartphone,
  Trash2,
  ShieldCheck,
} from "./Icons";
import { RANGE_PRESETS, noteName } from "../core/exercises";
import type { VoiceRange } from "../core/exercises";
import { saveRange, clearHistory, exportHistory } from "../core/storage";
import { AudioEngine, audioError } from "../core/audio";
import { useMicrophone } from "../hooks/useMicrophone";
import { MicrophoneStatus, MicrophoneGuide } from "./MicrophoneInfo";
import { MonitoringControls } from "./MonitoringControls";
import {
  loadSupportSound,
  loadVolume,
  saveVolume,
} from "../core/audioSettings";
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
    [audioErrorMessage, setAudioErrorMessage] = useState(""),
    [syncError, setSyncError] = useState(""),
    [notice, setNotice] = useState("");
  const [supportSound, setSupportSound] = useState(loadSupportSound);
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
    setAudioErrorMessage("");
    setPreviewing(true);
    const failed = (message: string) => {
      audio.stop();
      setPreviewing(false);
      setAudioErrorMessage(message);
    };
    try {
      await audio.reference(
        [{ midi: 60, start: 0, duration: 1.5 }],
        () => {},
        () => setPreviewing(false),
        failed,
        supportSound,
      );
    } catch (e) {
      failed(audioError(e));
    }
  }
  function update(low: number, high: number) {
    setNotice("");
    if (high < low) {
      setError("Your highest note must not be below your lowest note.");
      return;
    }
    setError("");
    onRange({ low, high });
    try {
      saveRange({ low, high });
      setNotice("Your range is saved.");
    } catch {
      setError("Your range is in use but could not be saved on this device.");
    }
  }
  return (
    <section className="settings-page page-enter">
      <div className="page-heading">
        <div>
          <h1>Settings</h1>
        </div>
      </div>
      <div className="settings-section-label">Your voice</div>
      <a className="range-test-entry" href="#registertest">
        <span>
          <strong>Find your vocal range</strong>
          <span>
            Explore gently up and down. You decide what feels comfortable.
          </span>
        </span>
        <span className="range-test-entry-action">Start test</span>
      </a>
      <button
        className="secondary"
        onClick={() =>
          document
            .getElementById("voice-monitoring-settings")
            ?.scrollIntoView({ behavior: "smooth", block: "start" })
        }
      >
        Voice monitoring · Hear yourself in headphones
      </button>
      <section className="settings-card">
        <h2>Your training range</h2>
        <p>
          These are your everyday training notes. Lessons that need more room
          wait until your range fits them. Changing these notes manually pauses
          automatic range exploration.
        </p>
        {loadVoiceSettings().profile && (
          <p className="small">
            Last full comfort test:{" "}
            {new Date(loadVoiceSettings().profile!.testedAt).toLocaleDateString(
              "en-GB",
            )}
            . Confirmed limits:{" "}
            {noteName(loadVoiceSettings().profile!.comfortable.low)}–
            {noteName(loadVoiceSettings().profile!.comfortable.high)}.
          </p>
        )}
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
            Lowest note
            <select
              value={range.low}
              onChange={(e) => update(Number(e.target.value), range.high)}
            >
              {Array.from({ length: 49 }, (_, i) => i + 36).map((n) => (
                <option key={n} value={n}>
                  {noteName(n)}
                </option>
              ))}
            </select>
          </label>
          <span>–</span>
          <label>
            Highest note
            <select
              value={range.high}
              onChange={(e) => update(range.low, Number(e.target.value))}
            >
              {Array.from({ length: 49 }, (_, i) => i + 36).map((n) => (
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
          New notes get their own progress chart. Your earlier results are kept.
        </p>
      </section>
      <div className="settings-section-label">Audio & headphones</div>
      <section className="settings-card audio-settings">
        <h2>Audio and headphones</h2>
        <SupportSoundSelect
          value={supportSound}
          onChange={setSupportSound}
          disabled={previewing}
        />
        <label htmlFor="reference-volume">
          Playback volume <strong>{Math.round(volume * 100)} %</strong>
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
              setAudioErrorMessage("");
            } catch {
              setAudioErrorMessage(
                "The volume could not be saved on this device.",
              );
            }
          }}
        />
        <button className="secondary" onClick={preview}>
          {previewing
            ? "Stop audio test"
            : `Test ${supportSound === "piano" ? "piano sound" : "sine tone"}`}
        </button>
        {audioErrorMessage && (
          <p className="notice" role="alert">
            {audioErrorMessage}
          </p>
        )}
        <details className="help-details">
          <summary>Audio output help</summary>
          <div>
            <p>
              Use your phone’s volume buttons too. On iPhone, choose speakers or
              headphones in Control Centre’s audio output menu. Bluetooth may
              add delay; wired headphones often give more precise timing.
              Calibrate audio sync with the headphones you use.
            </p>
          </div>
        </details>
      </section>
      <section className="settings-card microphone-card">
        <h2>Your microphone</h2>
        <p>
          Place your phone about 20–30 cm from your mouth, slightly to one side.
          Keep the bottom clear and sing at a normal volume in a quiet room.
        </p>
        <div className="microphone-check">
          <button className="secondary" onClick={checkMicrophone}>
            {checking === "loading"
              ? "Cancel microphone test"
              : checking === "running"
                ? "Stop microphone test"
                : "Test microphone"}
          </button>
          <span className="small muted">10 seconds · no recording saved</span>
          <MicrophoneStatus name={microphone} />
          {checking === "loading" && (
            <p role="status">Waiting for microphone permission…</p>
          )}
          {checking === "running" && (
            <div className="microphone-reading">
              <meter
                aria-label="Microphone sound level"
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
                  ? "The sound is clipping. Sing a little softer or move the microphone further away."
                  : input && input.rms >= 0.008
                    ? "Sound is coming through. Sing a comfortable note and watch the meter respond."
                    : "Sing a comfortable note. Very little sound is coming through right now."}
              </p>
            </div>
          )}
          {checkFinished && (
            <p role="status">Test complete. The microphone is off.</p>
          )}
          {microphoneError && (
            <p className="notice" role="alert">
              {microphoneError}
            </p>
          )}
        </div>
        <MicrophoneGuide />
      </section>
      <section className="settings-card" id="voice-monitoring-settings">
        <MonitoringControls />
      </section>
      <section className="settings-card">
        <h2>Sync audio and pitch</h2>
        <p>
          Align the piano and screen, then measure microphone delay. Listening
          and singing are calibrated separately.
        </p>
        {sync.id && (
          <p className="sync-summary">
            {sync.enabled ? "Calibration active" : "Calibration off"} ·
            Listening {sync.playbackMs} ms · Singing {sync.captureOutputMs} ms ·
            Microphone{" "}
            {sync.inputMeasured ? `${sync.inputMs} ms` : "not measured"}
          </p>
        )}
        <a className="secondary" href="#synk">
          {sync.id ? "Recalibrate" : "Calibrate headphones"}
        </a>
        {sync.id && (
          <button
            className="text-button"
            onClick={() => {
              try {
                saveSync({ ...sync, enabled: !sync.enabled });
                setSyncError("");
              } catch {
                setSyncError("Audio sync could not be saved.");
              }
            }}
          >
            {sync.enabled ? "Turn calibration off" : "Use saved calibration"}
          </button>
        )}
        {syncError && (
          <p className="notice" role="alert">
            {syncError}
          </p>
        )}
        <details className="help-details">
          <summary>When should I recalibrate?</summary>
          <div>
            <p>
              Use a saved calibration only with the same audio equipment. It
              turns off when an equipment change is detected. The adjustment
              cannot remove monitoring delay.
            </p>
          </div>
        </details>
      </section>
      <div className="settings-section-label">App & data</div>
      <section className="settings-card">
        <div className="settings-title">
          <Smartphone size={22} />
          <h2>Pitch Story on your home screen</h2>
        </div>
        <p>
          Open Pitch Story in Safari on your iPhone. Tap Share, then choose “Add
          to Home Screen”. After the first load, you can practise offline. New
          versions appear as “Update app” when you return to the menu.
        </p>
      </section>
      <HistorySettings onClear={onClear} />
      <p className="audio-credit">
        Piano sounds:{" "}
        <a
          href="https://github.com/Tonejs/audio/tree/master/salamander"
          target="_blank"
          rel="noreferrer"
        >
          Salamander Grand Piano
        </a>{" "}
        by Alexander Holm ·{" "}
        <a
          href="https://creativecommons.org/licenses/by/3.0/"
          target="_blank"
          rel="noreferrer"
        >
          CC BY 3.0
        </a>
        . Tuning, volume and release adapted.
      </p>
    </section>
  );
}

function HistorySettings({ onClear }: { onClear: () => void }) {
  const [confirm, setConfirm] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const remove = useRef<HTMLButtonElement>(null);
  const keep = useRef<HTMLButtonElement>(null);
  const returnFocus = useRef(false);

  useEffect(() => {
    if (confirm) {
      returnFocus.current = true;
      keep.current?.focus();
    } else if (returnFocus.current) {
      returnFocus.current = false;
      remove.current?.focus();
    }
  }, [confirm]);

  function download() {
    setError("");
    setNotice("");
    try {
      exportHistory();
    } catch {
      setError("Could not export data.");
    }
  }

  function deleteResults() {
    setError("");
    try {
      clearHistory();
      onClear();
      setConfirm(false);
      setNotice("History deleted.");
    } catch {
      setError("History could not be deleted.");
    }
  }

  function keepResults() {
    setError("");
    setConfirm(false);
  }

  return (
    <section className="settings-card history-settings">
      <div className="settings-title">
        <ShieldCheck size={22} />
        <h2>Your history stays with you</h2>
      </div>
      <p>
        This browser holds your lesson, song and pyramid scores, including those
        from earlier versions. Export them before clearing browser data or
        switching devices. Recordings stay on your device and are discarded when
        you leave a lesson.
      </p>
      <div className="history-actions">
        <a className="secondary" href="#udvikling">
          <ChartNoAxesCombined size={18} /> All saved results
        </a>
        <button className="secondary" onClick={download}>
          <Download size={18} /> Export history
        </button>
      </div>
      {confirm ? (
        <div
          className="clear-confirm"
          role="group"
          aria-label="Confirm deletion"
          onKeyDown={(e) => {
            if (e.key === "Escape") keepResults();
          }}
        >
          <p id="delete-consequences">
            Delete all saved attempts, song and pyramid scores and level
            progress? Your song files will stay. This cannot be undone.
          </p>
          <div>
            <button
              ref={keep}
              className="secondary"
              aria-describedby="delete-consequences"
              onClick={keepResults}
            >
              Keep history
            </button>
            <button
              className="danger"
              aria-describedby="delete-consequences"
              onClick={deleteResults}
            >
              Yes, delete history
            </button>
          </div>
        </div>
      ) : (
        <button
          ref={remove}
          className="text-button delete"
          onClick={() => {
            setError("");
            setNotice("");
            setConfirm(true);
          }}
        >
          <Trash2 size={16} /> Delete history
        </button>
      )}
      {error && (
        <p className="notice" role="alert">
          {error}
        </p>
      )}
      <p role="status">{notice}</p>
    </section>
  );
}
