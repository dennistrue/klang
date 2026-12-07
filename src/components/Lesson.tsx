import { useEffect, useRef, useState } from "react";
import {
  Check,
  ChevronDown,
  Headphones,
  Mic,
  Play,
  RotateCcw,
  Square,
  Trophy,
  X,
  Target,
  Waves,
  Zap,
  CircleHelp,
} from "lucide-react";
import {
  centsBetween,
  durationOf,
  hzToMidi,
  noteName,
  targetAt,
} from "../core/exercises";
import type { Exercise, Target as TargetNote } from "../core/exercises";
import type { Metrics } from "../core/scoring";
import { ROUND_LENGTH } from "../core/rounds";
import type { Attempt } from "../core/storage";
import { usePractice } from "../hooks/usePractice";
import { PitchLane } from "./PitchLane";
import { PitchChart } from "./PitchChart";
import { fmt } from "./History";
import { MicrophoneStatus, MicrophoneGuide } from "./MicrophoneInfo";
import type { PracticeContext } from "../core/practice";
function ScoringInfo({ exercise }: { exercise: Exercise }) {
  return (
    <details className="scoring-info">
      <summary>
        <CircleHelp size={16} /> Sådan bedømmes øvelsen{" "}
        <ChevronDown size={16} />
      </summary>
      <p>
        Præcision {Math.round(exercise.weights[0] * 100)} % · Stabilitet{" "}
        {Math.round(exercise.weights[1] * 100)} % · Ansats{" "}
        {Math.round(exercise.weights[2] * 100)} %.
      </p>
      <p>
        Præcision er den gennemsnitlige absolutte afvigelse fra måltonen.
        Stabilitet måler udsving omkring din egen gennemsnitstone. Ansats måler
        de første 250 ms med stemme på hver tone. Lavere er bedre. 100 cents
        svarer til én halvtone.
      </p>
      <p>
        Præcision og ansats giver 100 − 1,25 × cents; stabilitet giver 100 − 2 ×
        cents, alle begrænset til 0–100. Den vægtede score ganges med
        tonedækningen. Tavshed og utydelig lyd sænker dækningen. De første{" "}
        {exercise.settle.toLocaleString("da-DK")} sekunder af hver tone er
        indsvingsrum for præcision og stabilitet.
      </p>
    </details>
  );
}
export function Lesson({
  context,
  exercise,
  targets,
  roundIndex,
  history,
  onSaved,
  onExit,
  onContinue,
  onHistory,
}: {
  context: PracticeContext;
  exercise: Exercise;
  targets: TargetNote[];
  roundIndex: number;
  history: Attempt[];
  onSaved: () => void;
  onExit: () => void;
  onContinue: (result: Metrics) => void;
  onHistory: () => void;
}) {
  const practice = usePractice(exercise, targets, onSaved, context);
  const {
    recording,
    replaying,
    replayTime,
    replay,
    phase,
    time,
    frames,
    count,
    result,
    error,
    saveWarning,
    busy,
    reset,
    listen,
    sing,
  } = practice;
  const matching = () => history.filter((a) => a.key === practice.key);
  const [previous, setPrevious] = useState(matching);
  const heading = useRef<HTMLHeadingElement>(null);
  const screen =
    phase === "intro" || phase === "reference"
      ? "listen"
      : phase === "ready" || phase === "permission"
        ? "ready"
        : phase;
  const step = screen === "listen" ? 1 : screen === "result" ? 3 : 2;
  useEffect(() => {
    if (screen !== "result")
      setPrevious(history.filter((a) => a.key === practice.key));
  }, [screen, history, practice.key]);
  useEffect(() => {
    window.scrollTo(0, 0);
    heading.current?.focus({ preventScroll: true });
  }, [screen]);
  const current = targetAt(targets, frames.at(-1)?.time ?? time),
    last = frames.at(-1),
    cents = last?.hz && current ? centsBetween(last.hz, current.midi) : null;
  const improvement =
    result && previous.length
      ? result.score - previous.at(-1)!.metrics.score
      : null;
  const record =
    !!result &&
    previous.length > 0 &&
    result.score > Math.max(...previous.map((a) => a.metrics.score));
  const title =
    screen === "listen"
      ? targets.length === 1
        ? "Lyt til tonen"
        : "Lyt til tonerne"
      : screen === "ready"
        ? exercise.accompanied
          ? "Syng sammen med klaveret"
          : "Nu er det din tur"
        : screen === "countdown"
          ? "Klar, parat …"
          : screen === "singing"
            ? "Lad stemmen finde tonen"
            : result!.coverage < 0.3
              ? "Lad os prøve igen"
              : result!.score >= 85
                ? "Den sad lige i tonen!"
                : result!.score >= 60
                  ? "Godt på vej!"
                  : "Et skridt videre";
  function retry() {
    setPrevious(matching());
    reset();
  }
  return (
    <div className={`lesson practice-lesson lesson-${screen}`}>
      <header className="lesson-header">
        <button
          className="icon-button"
          onClick={onExit}
          aria-label="Afslut øvelse"
        >
          <X size={25} />
        </button>
        <div className="lesson-progress">
          <div className="lesson-meta">
            <span>{exercise.title}</span>
            <span>
              Forløb {roundIndex + 1} af {ROUND_LENGTH}
            </span>
          </div>
          <div
            className="step-track"
            role="progressbar"
            aria-label="Rundens forløb"
            aria-valuemin={0}
            aria-valuemax={ROUND_LENGTH}
            aria-valuenow={roundIndex + (screen === "result" ? 1 : 0)}
          >
            {Array.from({ length: ROUND_LENGTH }, (_, n) => (
              <span
                key={n}
                className={
                  n < roundIndex || (n === roundIndex && screen === "result")
                    ? "filled"
                    : n === roundIndex
                      ? "current"
                      : ""
                }
              />
            ))}
          </div>
          <div className="lesson-step-label">
            {["Lyt", "Syng", "Resultat"].map((label, i) => (
              <span
                key={label}
                aria-current={i + 1 === step ? "step" : undefined}
              >
                {label}
              </span>
            ))}
          </div>
        </div>
      </header>
      <main className="lesson-main">
        <div className="lesson-screen">
          <div className="lesson-heading">
            <span className="eyebrow">
              {step === 1
                ? `${context.mode === "varied" ? "NYE FORLØB" : "FASTE FORLØB"} · FØRST LYTTER DU`
                : step === 2
                  ? "SÅ SYNGER DU"
                  : "DIT RESULTAT"}
            </span>
            <h1 ref={heading} tabIndex={-1}>
              {title}
            </h1>
            <p>
              {screen !== "result"
                ? exercise.instruction
                : result!.coverage < 0.3
                  ? "Vi hørte kun lidt af din stemme. Prøv en tydelig “ah” tættere på mikrofonen."
                  : "Lidt øvelse ad gangen gør en forskel."}
            </p>
          </div>
          {screen !== "result" && (
            <>
              <div
                className={`training-stage ${screen === "singing" ? "singing-stage" : ""}`}
              >
                <div className="training-status" role="status">
                  {screen === "countdown" ? (
                    <>
                      <span className="countdown">{count}</span>
                      <span>Tonerne nærmer sig. Gør stemmen klar.</span>
                    </>
                  ) : screen === "singing" ? (
                    <>
                      <Mic size={20} />
                      <strong>
                        {last?.hz ? noteName(hzToMidi(last.hz)) : "—"}
                      </strong>
                      <span>
                        {cents === null
                          ? "Syng en tydelig “ah”"
                          : Math.abs(cents) < 20
                            ? "Lige på tonen"
                            : cents > 0
                              ? "Lidt lavere"
                              : "Lidt højere"}
                      </span>
                    </>
                  ) : phase === "reference" ? (
                    <>
                      <Headphones size={20} />
                      <span>Lyt, mens tonerne passerer linjen.</span>
                    </>
                  ) : screen === "ready" ? (
                    <>
                      <Mic size={20} />
                      <span>Din tur. Samme bane, din stemme.</span>
                    </>
                  ) : (
                    <>
                      <Headphones size={20} />
                      <span>Lyt først. Syng derefter.</span>
                    </>
                  )}
                </div>
                <PitchLane
                  targets={targets}
                  frames={screen === "singing" ? frames : []}
                  time={
                    screen === "listen"
                      ? phase === "reference"
                        ? time
                        : -1.6
                      : screen === "ready"
                        ? -3
                        : time
                  }
                  listening={screen === "listen"}
                  inputDelayMs={practice.sync.inputMs}
                />
                <div className="note-chips" aria-label="Måltoner">
                  {targets.map((t, i) => (
                    <span key={i}>{noteName(t.midi)}</span>
                  ))}
                </div>
                <div className="training-duration">
                  {durationOf(targets).toLocaleString("da-DK")} sekunder · Følg
                  tonerne fra højre mod venstre
                </div>
              </div>
              {screen === "listen" && <ScoringInfo exercise={exercise} />}
              {screen === "ready" && <MicrophoneGuide />}
            </>
          )}
          {screen === "result" && result && (
            <div className="result">
              <div className="score-area">
                <div
                  className="score-ring"
                  style={{
                    background: `conic-gradient(var(--accent) ${result.score * 3.6}deg, var(--line) 0deg)`,
                  }}
                >
                  <div>
                    <strong>{result.score}</strong>
                    <span>af 100 point</span>
                  </div>
                </div>
                {record ? (
                  <span className="result-badge">
                    <Trophy size={15} /> Din bedste score!
                  </span>
                ) : improvement !== null ? (
                  <span className="result-badge">
                    {improvement > 0 ? "+" : ""}
                    {improvement} point siden sidst
                  </span>
                ) : (
                  <span className="result-badge">
                    <Check size={15} /> Dit første forsøg med disse toner
                  </span>
                )}
              </div>
              <div className="result-metrics">
                <div>
                  <Target size={18} />
                  <span>Præcision</span>
                  <strong>
                    {fmt(result.accuracyCents)}
                    <small> cents</small>
                  </strong>
                </div>
                <div>
                  <Waves size={18} />
                  <span>Stabilitet</span>
                  <strong>
                    {fmt(result.stabilityCents)}
                    <small> cents</small>
                  </strong>
                </div>
                <div>
                  <Zap size={18} />
                  <span>Toneansats</span>
                  <strong>
                    {fmt(result.onsetCents)}
                    <small> cents</small>
                  </strong>
                </div>
                <div>
                  <Mic size={18} />
                  <span>Tonedækning</span>
                  <strong>
                    {fmt(result.coverage * 100)}
                    <small> %</small>
                  </strong>
                </div>
              </div>
              <p className="metrics-caption">
                Lavere cents er bedre · Højere dækning er bedre
              </p>
              {recording && (
                <div className="recording-player">
                  <button className="secondary full" onClick={replay}>
                    {replaying ? <Square size={18} /> : <Play size={18} />}
                    {replaying ? "Stop din sang" : "Hør din sang"}
                  </button>
                  <div
                    className="time-progress"
                    role="progressbar"
                    aria-label="Afspilning af din sang"
                    aria-valuemin={0}
                    aria-valuemax={durationOf(targets)}
                    aria-valuenow={replayTime}
                  >
                    <span
                      style={{
                        width: `${(replayTime / durationOf(targets)) * 100}%`,
                      }}
                    />
                  </div>
                  <p>
                    Kun på denne enhed. Optagelsen slettes, når du går videre.
                  </p>
                </div>
              )}
              <details className="attempt-detail">
                <summary>
                  Se dit toneforløb <ChevronDown size={17} />
                </summary>
                <PitchChart
                  targets={targets}
                  frames={frames}
                  time={time}
                  active={false}
                />
                <ScoringInfo exercise={exercise} />
              </details>
              <p className="saved-status" role="status">
                {saveWarning
                  ? "Resultatet er ikke gemt."
                  : "Gemt på din enhed. Godt sunget."}
              </p>
            </div>
          )}
          {error && (
            <div className="notice" role="alert">
              {error}
            </div>
          )}
          {saveWarning && (
            <div className="notice" role="alert">
              {saveWarning}
            </div>
          )}
        </div>
      </main>
      <footer className="lesson-footer">
        <MicrophoneStatus name={practice.microphone} />
        {screen !== "result" && (
          <p className="monitor-status">
            Medhør: {practice.monitoring ? "Til · brug hovedtelefoner" : "Fra"}
            {practice.sync.enabled && " · Lydsynk aktiv"}
          </p>
        )}
        {screen === "listen" &&
          (phase === "reference" ? (
            <button className="secondary full" onClick={reset}>
              <Square size={17} /> Stop afspilning
            </button>
          ) : (
            <button className="primary full" onClick={listen}>
              <Play size={18} fill="currentColor" /> Afspil reference
            </button>
          ))}
        {screen === "ready" && (
          <>
            {exercise.accompanied && (
              <label className="headphones-check lesson-headphones">
                <input
                  type="checkbox"
                  checked={practice.headphones}
                  onChange={(event) =>
                    practice.setHeadphones(event.target.checked)
                  }
                />
                Jeg bruger hovedtelefoner
              </label>
            )}
            <button
              className="primary full"
              disabled={
                phase === "permission" ||
                (!!exercise.accompanied && !practice.headphones)
              }
              onClick={sing}
            >
              <Mic size={19} />
              {phase === "permission"
                ? "Venter på mikrofon …"
                : exercise.accompanied
                  ? "Syng med klaveret"
                  : "Syng nu"}
            </button>
            <button className="text-button" disabled={busy} onClick={listen}>
              <RotateCcw size={16} /> Lyt igen
            </button>
          </>
        )}
        {(screen === "countdown" || screen === "singing") && (
          <button className="secondary full" onClick={reset}>
            <Square size={16} /> Stop forsøget
          </button>
        )}
        {screen === "result" && (
          <>
            <div className="result-actions">
              <button
                className="primary full"
                onClick={() => onContinue(result!)}
              >
                {roundIndex + 1 === ROUND_LENGTH
                  ? "Se rundens resultat"
                  : "Næste forløb"}
              </button>
              <button className="secondary full" onClick={retry}>
                <RotateCcw size={18} /> Prøv igen
              </button>
            </div>
            <div className="result-links">
              <button className="text-button" onClick={onHistory}>
                Se din udvikling
              </button>
              <button className="text-button" onClick={onExit}>
                Til øvelser
              </button>
            </div>
          </>
        )}
        {screen === "listen" && (
          <p>
            {exercise.accompanied
              ? "Du lytter først. Derefter spiller klaveret med."
              : "Du lytter først. Derefter synger du selv."}
          </p>
        )}
      </footer>
    </div>
  );
}
