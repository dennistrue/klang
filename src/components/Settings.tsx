import { useState } from "react";
import { Check, Download, Smartphone, Trash2, ShieldCheck } from "lucide-react";
import { RANGE_PRESETS, noteName } from "../core/exercises";
import type { VoiceRange } from "../core/exercises";
import { saveRange, clearHistory, exportHistory } from "../core/storage";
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
          <span className="eyebrow">GØR KLANG TIL DIT</span>
          <h1>Dit rum. Din stemme.</h1>
          <p>Et behageligt leje er en god begyndelse.</p>
        </div>
      </div>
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
      <section className="settings-card">
        <div className="settings-title">
          <Smartphone size={22} />
          <h2>Klang på din hjemmeskærm</h2>
        </div>
        <p>
          Åbn Klang i Safari på din iPhone. Tryk på Del, og vælg “Føj til
          hjemmeskærm”. Efter første indlæsning kan du også træne uden internet.
        </p>
      </section>
      <section className="settings-card">
        <div className="settings-title">
          <ShieldCheck size={22} />
          <h2>Din historik bliver hos dig</h2>
        </div>
        <p>
          Resultater gemmes kun i denne browser. Lyd optages ikke. Eksportér
          dine resultater, før du rydder browserdata eller skifter enhed.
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
            <p>Slet alle gemte forsøg? Det kan ikke fortrydes.</p>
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
