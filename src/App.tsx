import { useEffect, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowRight,
  AudioLines,
  Check,
  ChevronDown,
  CircleHelp,
  Headphones,
  Leaf,
  Mic,
  Play,
  RotateCcw,
  Settings2,
  ShieldCheck,
  Square,
  TrendingUp,
  X,
  Download,
  Trash2,
} from "lucide-react";
import {
  EXERCISES,
  RANGE_PRESETS,
  makeTargets,
  durationOf,
  noteName,
  targetAt,
  centsBetween,
  hzToMidi,
} from "./core/exercises";
import { AudioEngine, audioError } from "./core/audio";
import { comparisonKey, scoreAttempt, SCORING_VERSION } from "./core/scoring";
import type { Metrics, PitchFrame } from "./core/scoring";
import {
  loadHistory,
  loadRange,
  saveRange,
  saveAttempt,
  clearHistory,
  exportHistory,
} from "./core/storage";
import { PitchChart } from "./components/PitchChart";
import { History, fmt } from "./components/History";
import "./styles.css";
type Phase =
  | "idle"
  | "reference"
  | "ready"
  | "permission"
  | "countdown"
  | "singing"
  | "result";
function Motif({
  offsets,
  large = false,
}: {
  offsets: number[];
  large?: boolean;
}) {
  return (
    <svg
      viewBox="0 0 120 48"
      className={large ? "motif large" : "motif"}
      aria-hidden="true"
    >
      <line
        x1="2"
        x2="118"
        y1="37"
        y2="37"
        stroke="currentColor"
        opacity=".14"
      />
      {offsets.map((o, i) => (
        <rect
          key={i}
          x={5 + i * (110 / offsets.length)}
          y={29 - o * 3}
          width={110 / offsets.length - 6}
          height="7"
          rx="3.5"
          fill="currentColor"
        />
      ))}
      {offsets.length === 1 && (
        <>
          <line
            x1="10"
            x2="10"
            y1="10"
            y2="43"
            stroke="currentColor"
            opacity=".3"
          />
          <circle cx="10" cy="10" r="3" fill="currentColor" />
        </>
      )}
    </svg>
  );
}
export default function App() {
  const [page, setPage] = useState<"train" | "history">("train"),
    [exerciseId, setExerciseId] = useState("match"),
    [range, setRange] = useState(loadRange);
  const [history, setHistory] = useState(() => loadHistory().attempts),
    [warning, setWarning] = useState(() => loadHistory().warning);
  const [phase, setPhase] = useState<Phase>("idle"),
    [time, setTime] = useState(0),
    [frames, setFrames] = useState<PitchFrame[]>([]),
    [count, setCount] = useState(3),
    [result, setResult] = useState<Metrics | null>(null),
    [error, setError] = useState("");
  const [modal, setModal] = useState(false),
    [rangeError, setRangeError] = useState(""),
    [confirmClear, setConfirmClear] = useState(false);
  const [engine] = useState(() => new AudioEngine()),
    dialog = useRef<HTMLDialogElement>(null),
    practice = useRef<HTMLElement>(null);
  const exercise = EXERCISES.find((e) => e.id === exerciseId)!,
    targets = makeTargets(exercise, range),
    key = comparisonKey(exercise, targets),
    attempts = history.filter((a) => a.key === key);
  const busy = ["reference", "permission", "countdown", "singing"].includes(
    phase,
  );
  const lastFrame = frames.at(-1),
    current = targetAt(targets, time),
    cents =
      lastFrame?.hz && current
        ? centsBetween(lastFrame.hz, current.midi)
        : null;
  useEffect(() => () => engine.close(), [engine]);
  useEffect(() => {
    const hidden = () => {
      if (document.hidden && busy) {
        engine.stop();
        setPhase("idle");
        setFrames([]);
        setError(
          "Forsøget blev afbrudt, fordi appen kom i baggrunden. Det blev ikke gemt.",
        );
      }
    };
    document.addEventListener("visibilitychange", hidden);
    return () => document.removeEventListener("visibilitychange", hidden);
  }, [busy, engine]);
  useEffect(() => {
    if (modal) dialog.current?.showModal();
    else dialog.current?.close();
  }, [modal]);
  function stop() {
    engine.stop();
    setPhase("idle");
    setTime(0);
    setFrames([]);
    setError("");
    setResult(null);
  }
  function fail(message: string) {
    engine.stop();
    setError(message);
    setPhase("idle");
  }
  async function listen() {
    setError("");
    setResult(null);
    setFrames([]);
    setTime(0);
    setPhase("reference");
    try {
      await engine.reference(
        targets,
        setTime,
        () => {
          setPhase("ready");
          setTime(0);
        },
        fail,
      );
    } catch (e) {
      fail(audioError(e));
    }
  }
  async function sing() {
    setError("");
    setFrames([]);
    setTime(0);
    setPhase("permission");
    try {
      await engine.sing(
        targets,
        (n) => {
          setCount(n);
          setPhase(n ? "countdown" : "singing");
        },
        (f) => {
          setTime(f.time);
          setFrames((previous) => [...previous, f]);
        },
        (all) => {
          const metrics = scoreAttempt(exercise, targets, all);
          setFrames(all);
          setResult(metrics);
          setTime(durationOf(targets));
          setPhase("result");
          try {
            setHistory(
              saveAttempt({
                id: crypto.randomUUID(),
                date: new Date().toISOString(),
                exerciseId: exercise.id,
                key,
                notes: targets.map((t) => noteName(t.midi)).join(" → "),
                version: SCORING_VERSION,
                metrics,
              }),
            );
            setWarning("");
          } catch (e) {
            setWarning((e as Error).message);
          }
        },
        fail,
      );
    } catch (e) {
      fail(audioError(e));
    }
  }
  function choose(id: string) {
    stop();
    setExerciseId(id);
    practice.current?.scrollIntoView({
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
      block: "start",
    });
  }
  function updateRange(low: number, high: number) {
    if (high - low < 7) {
      setRangeError(
        "Vælg mindst 7 halvtoner, så alle øvelser kan være i dit register.",
      );
      return;
    }
    setRangeError("");
    setRange({ low, high });
    stop();
    try {
      saveRange({ low, high });
    } catch {
      setRangeError("Registeret bruges nu, men kunne ikke gemmes på enheden.");
    }
  }
  const days = new Set(
    history.map((a) => new Date(a.date).toLocaleDateString("da-DK")),
  ).size;
  return (
    <>
      <header className="site-header">
        <a
          className="brand"
          href="#"
          aria-label="Klang – forsiden"
          onClick={(e) => {
            e.preventDefault();
            stop();
            setPage("train");
          }}
        >
          <AudioLines size={30} strokeWidth={2} />
          <span>
            klang<span className="brand-dot">.</span>
          </span>
        </a>
        <nav aria-label="Hovednavigation">
          <button
            className={page === "train" ? "active" : ""}
            onClick={() => {
              stop();
              setPage("train");
            }}
          >
            <AudioLines size={17} />
            Træning
          </button>
          <button
            className={page === "history" ? "active" : ""}
            onClick={() => {
              stop();
              setPage("history");
            }}
          >
            <TrendingUp size={17} />
            Udvikling
          </button>
        </nav>
        <button
          className="register-button"
          onClick={() => {
            stop();
            setModal(true);
          }}
        >
          <Settings2 size={17} />
          <span>
            Dit register{" "}
            <strong>
              {noteName(range.low)}–{noteName(range.high)}
            </strong>
          </span>
          <ChevronDown size={14} />
        </button>
      </header>
      <main>
        {warning && (
          <div className="notice" role="alert">
            {warning}
          </div>
        )}
        {page === "train" ? (
          <>
            <section className="hero">
              <div>
                <div className="eyebrow hero-label">
                  <span className="tiny-dot" /> LIDT TRÆNING. MERE
                  TONESIKKERHED.
                </div>
                <h1>
                  Find tonen.
                  <br />
                  <span>Styrk din stemme.</span>
                </h1>
                <p>
                  Et øjeblik med din stemme. Lyt, syng, og se dig selv blive
                  bedre.
                </p>
              </div>
              <div className="hero-art" aria-hidden="true">
                <div className="art-ring r1" />
                <div className="art-ring r2" />
                <div className="art-ring r3" />
                <div className="wave">
                  {[
                    18, 32, 55, 78, 105, 126, 104, 75, 47, 63, 92, 113, 85, 57,
                    32, 18,
                  ].map((h, i) => (
                    <i key={i} style={{ height: h }} />
                  ))}
                </div>
                <span>DIN STEMME. DIT TEMPO.</span>
              </div>
            </section>
            <div className="training-layout">
              <section ref={practice} className="panel practice">
                <div className="practice-heading">
                  <div className="eyebrow">
                    DIT ØVERUM{" "}
                    <span>
                      /{" "}
                      {String(EXERCISES.indexOf(exercise) + 1).padStart(2, "0")}
                    </span>
                  </div>
                  <span className="level-tag">{exercise.level}</span>
                </div>
                <div className="exercise-title">
                  <h2>{exercise.title}</h2>
                  <span>
                    {targets.length} {targets.length === 1 ? "tone" : "toner"}
                    <i /> {durationOf(targets).toLocaleString("da-DK")} sek.
                  </span>
                </div>
                <p className="instruction">{exercise.instruction}</p>
                <div className="steps">
                  <span
                    className={
                      phase === "idle" || phase === "reference" ? "current" : ""
                    }
                  >
                    <b>1</b> Lyt til tonen
                  </span>
                  <span
                    className={
                      ["ready", "permission", "countdown", "singing"].includes(
                        phase,
                      )
                        ? "current"
                        : ""
                    }
                  >
                    <b>2</b> Syng den selv
                  </span>
                  <span className={phase === "result" ? "current" : ""}>
                    <b>3</b> Se dit resultat
                  </span>
                </div>
                <div className="graph-area">
                  <div className="graph-top">
                    <span>
                      <i className="legend target" /> Måltoner{" "}
                      <i className="legend voice" /> Din stemme
                    </span>
                    <span className="note-sequence">
                      {targets.map((t) => noteName(t.midi)).join(" · ")}
                    </span>
                  </div>
                  <PitchChart
                    targets={targets}
                    frames={frames}
                    time={time}
                    active={phase === "singing" || phase === "reference"}
                  />
                  {phase === "countdown" && (
                    <div className="countdown">
                      <strong>{count}</strong>
                      <span>Gør dig klar til at synge</span>
                    </div>
                  )}
                </div>
                <div
                  className={`feedback ${phase === "singing" ? "live" : ""}`}
                  role="status"
                >
                  {phase === "idle" && (
                    <>
                      <Headphones size={17} /> Start med at lytte. Så er det din
                      tur.
                    </>
                  )}
                  {phase === "reference" && (
                    <>
                      <AudioLines size={17} /> Lyt til referencen …
                    </>
                  )}
                  {phase === "ready" && (
                    <>
                      <Mic size={17} /> Din tur. Syng efter nedtællingen.
                    </>
                  )}
                  {phase === "permission" && <>Venter på mikrofonadgang …</>}
                  {phase === "countdown" && (
                    <>Træk vejret roligt. Syng, når markøren starter.</>
                  )}
                  {phase === "singing" && (
                    <>
                      <span className="tiny-dot" />
                      {cents === null
                        ? "Syng en tydelig “ah” …"
                        : `${noteName(hzToMidi(lastFrame!.hz!))} · ${Math.round(cents) > 0 ? "+" : ""}${Math.round(cents)} cents · ${Math.abs(cents) < 15 ? "På tonen" : cents > 0 ? "Lidt lavere" : "Lidt højere"}`}
                    </>
                  )}
                  {phase === "result" && (
                    <>
                      <Check size={17} /> Forsøget er færdigt
                      {warning ? "" : " og gemt på din enhed"}.
                    </>
                  )}
                </div>
                {error && (
                  <div role="alert" className="error">
                    {error}
                  </div>
                )}
                {result && (
                  <div className="result">
                    <div className="score-ring">
                      <strong>{result.score}</strong>
                      <span>af 100</span>
                    </div>
                    <div className="result-body">
                      <h3>
                        {result.coverage < 0.3
                          ? "Vi hørte kun lidt af din stemme"
                          : result.score >= 85
                            ? "Tonen sidder lige i skabet"
                            : result.score >= 60
                              ? "Godt på vej"
                              : "Hvert forsøg tæller"}
                      </h3>
                      <div className="result-metrics">
                        <span>
                          Præcision <b>{fmt(result.accuracyCents)} ct</b>
                        </span>
                        <span>
                          Stabilitet <b>{fmt(result.stabilityCents)} ct</b>
                        </span>
                        <span>
                          Ansats <b>{fmt(result.onsetCents)} ct</b>
                        </span>
                        <span>
                          Dækning <b>{fmt(result.coverage * 100)} %</b>
                        </span>
                      </div>
                    </div>
                  </div>
                )}
                <div className="practice-actions">
                  {busy ? (
                    <button className="primary" onClick={stop}>
                      <Square size={16} /> Stop forsøget
                    </button>
                  ) : phase === "ready" ? (
                    <>
                      <button className="primary" onClick={sing}>
                        <Mic size={17} /> Syng nu <ArrowRight size={17} />
                      </button>
                      <button
                        className="secondary"
                        onClick={listen}
                        aria-label="Lyt igen"
                      >
                        <RotateCcw size={17} />
                        <span>Lyt igen</span>
                      </button>
                    </>
                  ) : (
                    <button className="primary" onClick={listen}>
                      {phase === "result" ? (
                        <RotateCcw size={17} />
                      ) : (
                        <Play size={16} fill="currentColor" />
                      )}
                      {phase === "result" ? "Prøv igen" : "Afspil reference"}
                      <ArrowRight size={17} />
                    </button>
                  )}
                  <span className="action-hint">
                    {busy
                      ? "Du kan altid starte forfra."
                      : "Lyt først. Syng bagefter."}
                  </span>
                </div>
                <details className="scoring-info">
                  <summary>
                    <CircleHelp size={14} /> Sådan bedømmes øvelsen
                  </summary>
                  <p>
                    Præcision {Math.round(exercise.weights[0] * 100)} % ·
                    Stabilitet {Math.round(exercise.weights[1] * 100)} % ·
                    Ansats {Math.round(exercise.weights[2] * 100)} %. Præcision
                    er den gennemsnitlige absolutte afvigelse fra måltonen.
                    Stabilitet måler udsving omkring din egen gennemsnitstone.
                    Ansats måler de første 250 ms med stemme på hver tone.
                  </p>
                  <p>
                    1 halvtone = 100 cents. Lavere afvigelser er bedre.
                    Præcision og ansats giver 100 − 1,25 × cents; stabilitet
                    giver 100 − 2 × cents, alle begrænset til 0–100. Den vægtede
                    score ganges med tonedækningen. Tavshed og utydelig lyd
                    sænker dækningen. De første{" "}
                    {exercise.settle.toLocaleString("da-DK")} sekunder af hver
                    tone er indsvingsrum for præcision og stabilitet. Scoren er
                    et træningsmål, ikke en klinisk vurdering.
                  </p>
                </details>
              </section>
              <aside className="practice-sidebar">
                <section className="progress-card">
                  <div className="eyebrow">
                    <TrendingUp size={16} /> DIN UDVIKLING
                  </div>
                  <h2>
                    Øvelse gør
                    <br />
                    tonesikker.
                  </h2>
                  <p>
                    En lille indsats i dag.
                    <br />
                    En sikrere stemme i morgen.
                  </p>
                  <div className="stats">
                    <div>
                      <strong>
                        {history.length.toString().padStart(2, "0")}
                      </strong>
                      <span>forsøg i alt</span>
                    </div>
                    <div>
                      <strong>{days.toString().padStart(2, "0")}</strong>
                      <span>træningsdage</span>
                    </div>
                  </div>
                  <div className="mini-history">
                    <span>Denne øvelse · samme toner</span>
                    <div>
                      <span>Seneste score</span>
                      <strong>
                        {attempts.length ? attempts.at(-1)!.metrics.score : "—"}
                        <small> / 100</small>
                      </strong>
                    </div>
                    <div>
                      <span>Bedste score</span>
                      <strong>
                        {attempts.length
                          ? Math.max(...attempts.map((a) => a.metrics.score))
                          : "—"}
                        <small> / 100</small>
                      </strong>
                    </div>
                  </div>
                  <button
                    onClick={() => {
                      stop();
                      setPage("history");
                    }}
                    className="text-button"
                  >
                    Se din udvikling <ArrowRight size={17} />
                  </button>
                </section>
                <div className="tip">
                  <Leaf size={21} />
                  <div>
                    <h3>Giv stemmen plads</h3>
                    <p>
                      Find et roligt sted, og syng i et behageligt leje. Et par
                      fokuserede minutter er en god start.
                    </p>
                  </div>
                </div>
              </aside>
            </div>
            <section className="library">
              <div className="section-title">
                <div>
                  <span className="eyebrow">ET SKRIDT AD GANGEN</span>
                  <h2>Dit øvelsesbibliotek</h2>
                </div>
                <span>
                  7 øvelser · Alt er åbent <ArrowDown size={14} />
                </span>
              </div>
              <div className="exercise-grid">
                {EXERCISES.map((e, i) => (
                  <button
                    key={e.id}
                    className={`exercise-card ${e.id === exerciseId ? "selected" : ""}`}
                    onClick={() => choose(e.id)}
                    aria-pressed={e.id === exerciseId}
                  >
                    <div className="card-top">
                      <span className="exercise-number">
                        {String(i + 1).padStart(2, "0")}
                      </span>
                      <span>{e.level}</span>
                      {e.id === exerciseId ? (
                        <div className="selected-check">
                          <Check size={13} />
                        </div>
                      ) : (
                        <ArrowRight size={16} />
                      )}
                    </div>
                    <Motif offsets={e.offsets} />
                    <h3>{e.title}</h3>
                    <p>{e.description}</p>
                    <div className="card-bottom">
                      <span>
                        {e.offsets.length}{" "}
                        {e.offsets.length === 1 ? "tone" : "toner"} ·{" "}
                        {(e.offsets.length * e.seconds).toLocaleString("da-DK")}{" "}
                        sek.
                      </span>
                      <span>
                        {e.id === exerciseId ? "Valgt" : "Vælg øvelse"}
                      </span>
                    </div>
                  </button>
                ))}
                <div className="library-note">
                  <AudioLines size={28} strokeWidth={1.2} />
                  <h3>
                    Ingen hast.
                    <br />
                    Bare fremskridt.
                  </h3>
                  <p>
                    Gentag en øvelse, så ofte du vil.
                    <br />
                    Du bestemmer tempoet.
                  </p>
                </div>
              </div>
            </section>
          </>
        ) : (
          <History history={history} initialExercise={exerciseId} />
        )}
        <footer>
          <span>
            <ShieldCheck size={15} /> Din stemme bliver hos dig. Alt gemmes
            lokalt.
          </span>
          <span>klang · Ét forsøg ad gangen.</span>
        </footer>
      </main>
      <dialog
        ref={dialog}
        onCancel={() => setModal(false)}
        onClick={(e) => {
          if (e.target === dialog.current) setModal(false);
        }}
      >
        <div className="dialog-heading">
          <div>
            <span className="eyebrow">GØR DET TIL DIT</span>
            <h2>Dit stemmeregister</h2>
          </div>
          <button
            className="icon-button"
            onClick={() => setModal(false)}
            aria-label="Luk indstillinger"
          >
            <X size={21} />
          </button>
        </div>
        <p>
          Vælg toner, du kan synge behageligt. Alle øvelser tilpasses
          automatisk.
        </p>
        <div className="presets">
          {RANGE_PRESETS.map((r) => (
            <button
              key={r.name}
              className={
                range.low === r.low && range.high === r.high ? "selected" : ""
              }
              onClick={() => updateRange(r.low, r.high)}
            >
              {r.name}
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
              onChange={(e) => updateRange(Number(e.target.value), range.high)}
            >
              {Array.from({ length: 42 }, (_, i) => i + 36).map((n) => (
                <option key={n} value={n}>
                  {noteName(n)}
                </option>
              ))}
            </select>
          </label>
          <span>—</span>
          <label>
            Højeste tone
            <select
              value={range.high}
              onChange={(e) => updateRange(range.low, Number(e.target.value))}
            >
              {Array.from({ length: 42 }, (_, i) => i + 43).map((n) => (
                <option key={n} value={n}>
                  {noteName(n)}
                </option>
              ))}
            </select>
          </label>
        </div>
        {rangeError && (
          <p className="error" role="alert">
            {rangeError}
          </p>
        )}
        <p className="small muted">
          Nye toner får deres egen udviklingskurve. Dine tidligere resultater
          bevares.
        </p>
        <div className="settings-section">
          <h3>På din iPhone</h3>
          <p>
            Åbn appen i Safari. Tryk på Del, og vælg “Føj til hjemmeskærm”.
            Efter første indlæsning kan du også træne uden internet.
          </p>
        </div>
        <div className="settings-section">
          <h3>Din historik</h3>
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
                setRangeError("Kunne ikke eksportere data.");
              }
            }}
          >
            <Download size={16} /> Eksportér historik
          </button>
          {confirmClear ? (
            <div className="clear-confirm">
              <p>Slet alle dine gemte forsøg? Det kan ikke fortrydes.</p>
              <button
                className="danger"
                onClick={() => {
                  try {
                    clearHistory();
                    setHistory([]);
                    setWarning("");
                    setConfirmClear(false);
                  } catch {
                    setRangeError("Historikken kunne ikke slettes.");
                  }
                }}
              >
                Ja, slet historik
              </button>
              <button
                className="secondary"
                onClick={() => setConfirmClear(false)}
              >
                Behold historik
              </button>
            </div>
          ) : (
            <button
              className="text-button delete"
              onClick={() => setConfirmClear(true)}
            >
              <Trash2 size={14} /> Slet historik
            </button>
          )}
        </div>
        <button className="primary full" onClick={() => setModal(false)}>
          Klar til at synge <Check size={17} />
        </button>
      </dialog>
    </>
  );
}
