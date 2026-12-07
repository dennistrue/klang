import { useState } from "react";
import { Check, RotateCcw, Trophy, X } from "lucide-react";
import { EXERCISES, noteName } from "../core/exercises";
import type { Exercise, VoiceRange, Target } from "../core/exercises";
import { makeRound, ROUND_LENGTH } from "../core/rounds";
import type { Metrics } from "../core/scoring";
import type { Attempt } from "../core/storage";
import { Lesson } from "./Lesson";
type Completed = { targets: Target[]; metrics: Metrics };
export function PracticeRound({
  exercise,
  range,
  history,
  onSaved,
  onExit,
  onNext,
  onHistory,
}: {
  exercise: Exercise;
  range: VoiceRange;
  history: Attempt[];
  onSaved: () => void;
  onExit: () => void;
  onNext: (id: string) => void;
  onHistory: () => void;
}) {
  const [variants, setVariants] = useState(() => makeRound(exercise, range));
  const [completed, setCompleted] = useState<Completed[]>([]),
    [roundNumber, setRoundNumber] = useState(0);
  const order = [
    ...EXERCISES.filter((e) => e.accompanied),
    ...EXERCISES.filter((e) => !e.accompanied),
  ];
  const index = completed.length,
    next = order[order.indexOf(exercise) + 1];
  function newRound() {
    setVariants(makeRound(exercise, range));
    setCompleted([]);
    setRoundNumber((n) => n + 1);
    window.scrollTo(0, 0);
  }
  if (index < ROUND_LENGTH)
    return (
      <Lesson
        key={`${roundNumber}-${index}`}
        exercise={exercise}
        targets={variants[index]}
        roundIndex={index}
        history={history}
        onSaved={onSaved}
        onExit={onExit}
        onHistory={onHistory}
        onContinue={(metrics) => {
          setCompleted((previous) => [
            ...previous,
            { targets: variants[index], metrics },
          ]);
          window.scrollTo(0, 0);
        }}
      />
    );
  const score = Math.round(
    completed.reduce((sum, c) => sum + c.metrics.score, 0) / ROUND_LENGTH,
  );
  return (
    <div className="lesson round-summary page-enter">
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
              {ROUND_LENGTH} af {ROUND_LENGTH} forløb
            </span>
          </div>
          <div className="step-track">
            {completed.map((_, i) => (
              <span className="filled" key={i} />
            ))}
          </div>
        </div>
      </header>
      <main className="lesson-main">
        <div className="lesson-heading">
          <span className="eyebrow">FEM FORLØB. GODT ARBEJDE.</span>
          <h1>Runden er gennemført!</h1>
          <p>Fem forskellige toneforløb. Ét skridt videre.</p>
        </div>
        <div className="score-area">
          <Trophy size={30} />
          <div
            className="score-ring"
            style={{
              background: `conic-gradient(var(--accent) ${score * 3.6}deg, var(--line) 0deg)`,
            }}
          >
            <div>
              <strong>{score}</strong>
              <span>i gennemsnit</span>
            </div>
          </div>
        </div>
        <div className="round-results">
          {completed.map((c, i) => (
            <div key={i}>
              <span className="round-result-number">
                <Check size={16} />
              </span>
              <div>
                <strong>Forløb {i + 1}</strong>
                <span>
                  {c.targets.map((t) => noteName(t.midi)).join(" · ")}
                </span>
              </div>
              <b>
                {c.metrics.score}
                <small> / 100</small>
              </b>
            </div>
          ))}
        </div>
        <p className="metrics-caption">
          Gennemsnittet bruger dit seneste forsøg i hvert forløb.
          <br />I historikken sammenlignes ens toneforløb hver for sig.
        </p>
      </main>
      <footer className="lesson-footer">
        <button className="primary full" onClick={newRound}>
          <RotateCcw size={18} /> Ny runde
        </button>
        {next && (
          <button className="secondary full" onClick={() => onNext(next.id)}>
            Næste øvelsestype
          </button>
        )}
        <div className="result-links">
          <button className="text-button" onClick={onHistory}>
            Se din udvikling
          </button>
          <button className="text-button" onClick={onExit}>
            Til øvelser
          </button>
        </div>
      </footer>
    </div>
  );
}
