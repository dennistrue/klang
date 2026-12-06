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
  AudioLines,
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
import { comparisonKey } from "../core/scoring";
import type { Metrics } from "../core/scoring";
import { ROUND_LENGTH } from "../core/rounds";
import type { Attempt } from "../core/storage";
import { usePractice } from "../hooks/usePractice";
import { PitchChart } from "./PitchChart";
import { fmt } from "./History";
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
  exercise,
  targets,
  roundIndex,
  history,
  onSaved,
  onExit,
  onContinue,
  onHistory,
}: {
  exercise: Exercise;
  targets: TargetNote[];
  roundIndex: number;
  history: Attempt[];
  onSaved: () => void;
  onExit: () => void;
  onContinue: (result: Metrics) => void;
  onHistory: () => void;
}) {
  const practice = usePractice(exercise, targets, onSaved);
  const {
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
  const matching = () =>
    history.filter((a) => a.key === comparisonKey(exercise, targets));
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
    window.scrollTo(0, 0);
    heading.current?.focus({ preventScroll: true });
  }, [screen]);
  const current = targetAt(targets, time),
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
        ? "Nu er det din tur"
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
    <div className={`lesson lesson-${screen}`}>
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
        <div className="lesson-screen page-enter" key={screen}>
          <div className="lesson-heading">
            <span className="eyebrow">
              {step === 1
                ? "FØRST LYTTER DU"
                : step === 2
                  ? "SÅ SYNGER DU"
                  : "DIT RESULTAT"}
            </span>
            <h1 ref={heading} tabIndex={-1}>
              {title}
            </h1>
            <p>
              {screen === "listen"
                ? exercise.instruction
                : screen === "ready"
                  ? "Gengiv det, du lige har hørt. Vi tæller ned fra tre."
                  : screen === "countdown"
                    ? "Træk vejret roligt. Syng, når markøren starter."
                    : screen === "singing"
                      ? "Syng en behagelig “ah”, og følg måltonerne."
                      : result!.coverage < 0.3
                        ? "Vi hørte kun lidt af din stemme. Prøv en tydelig “ah” tættere på mikrofonen."
                        : "Lidt øvelse ad gangen gør en forskel."}
            </p>
          </div>
          {screen === "listen" && (
            <>
              <div
                className={`listen-stage ${phase === "reference" ? "playing" : ""}`}
              >
                <div className="listening-orb">
                  <Headphones size={42} strokeWidth={1.6} />
                  <span className="orb-ring" />
                </div>
                <div className="note-chips" aria-label="Måltoner">
                  {targets.map((t, i) => (
                    <span
                      className={
                        phase === "reference" && current === t ? "sounding" : ""
                      }
                      key={i}
                    >
                      {noteName(t.midi)}
                    </span>
                  ))}
                </div>
                <div className="reference-chart">
                  <PitchChart
                    targets={targets}
                    frames={[]}
                    time={time}
                    active={phase === "reference"}
                  />
                </div>
                <p className="listen-status" role="status">
                  {phase === "reference" ? (
                    <>
                      <AudioLines size={17} /> Lyt … så er det din tur
                    </>
                  ) : (
                    <>
                      <Headphones size={17} />{" "}
                      {durationOf(targets).toLocaleString("da-DK")} sekunders
                      reference
                    </>
                  )}
                </p>
              </div>
              <ScoringInfo exercise={exercise} />
            </>
          )}
          {screen === "ready" && (
            <div className="ready-stage">
              <div className="mic-orb">
                <Mic size={58} strokeWidth={1.6} />
                <span className="ready-check">
                  <Check size={18} />
                </span>
              </div>
              <div className="note-chips">
                {targets.map((t, i) => (
                  <span key={i}>{noteName(t.midi)}</span>
                ))}
              </div>
              <div className="ready-tip">
                <span className="count-icon">3</span>
                <div>
                  <strong>En rolig start</strong>
                  <p>
                    Tre sekunders nedtælling.
                    <br />
                    Derefter er det kun din stemme.
                  </p>
                </div>
              </div>
            </div>
          )}
          {screen === "countdown" && (
            <div className="countdown-stage">
              <div className="countdown" role="status" aria-live="assertive">
                <strong key={count}>{count}</strong>
              </div>
              <span className="pill">
                <Mic size={15} /> Mikrofonen er klar
              </span>
            </div>
          )}
          {screen === "singing" && (
            <div className="singing-stage">
              <div
                className={`live-pitch ${cents !== null && Math.abs(cents) < 15 ? "on-pitch" : ""}`}
              >
                <span>DIN STEMME</span>
                <strong>{last?.hz ? noteName(hzToMidi(last.hz)) : "—"}</strong>
                <p>
                  {cents === null
                    ? "Vi lytter …"
                    : `${Math.round(cents) > 0 ? "+" : ""}${Math.round(cents)} cents`}
                </p>
              </div>
              <div className="live-chart">
                <div className="chart-legend">
                  <span>
                    <i />
                    Måltone
                  </span>
                  <span>
                    <i />
                    Din stemme
                  </span>
                </div>
                <PitchChart
                  targets={targets}
                  frames={frames}
                  time={time}
                  active
                />
              </div>
              <div className="pitch-direction">
                {cents === null ? (
                  <>
                    <Mic size={18} /> Syng en tydelig “ah”
                  </>
                ) : Math.abs(cents) < 15 ? (
                  <>
                    <Check size={18} /> Lige på tonen
                  </>
                ) : cents > 0 ? (
                  "Prøv lidt lavere"
                ) : (
                  "Prøv lidt højere"
                )}
              </div>
              <div
                className="time-progress"
                role="progressbar"
                aria-label="Forsøgets tid"
                aria-valuemin={0}
                aria-valuemax={durationOf(targets)}
                aria-valuenow={Math.min(time, durationOf(targets))}
              >
                <span
                  style={{ width: `${(time / durationOf(targets)) * 100}%` }}
                />
              </div>
            </div>
          )}
          {screen === "result" && result && (
            <div className="result">
              <div className="score-area">
                <span className="score-spark s1">✦</span>
                <span className="score-spark s2">✧</span>
                <div
                  className="score-ring"
                  style={{
                    background: `conic-gradient(#84b54a ${result.score * 3.6}deg, #e6eddc 0deg)`,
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
            <button
              className="primary full"
              disabled={phase === "permission"}
              onClick={sing}
            >
              <Mic size={19} />
              {phase === "permission" ? "Venter på mikrofon …" : "Syng nu"}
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
          <p>Du lytter først. Derefter synger du selv.</p>
        )}
      </footer>
    </div>
  );
}
