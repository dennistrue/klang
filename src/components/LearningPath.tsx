import { useEffect, useRef } from "react";
import { Check, LockKeyhole, ArrowRight } from "lucide-react";
import {
  LEVELS,
  levelProgress,
  levelUnlocked,
  exerciseById,
  REQUIRED_PASSES,
} from "../core/levels";
import { noteName } from "../core/exercises";
import type { VoiceRange } from "../core/exercises";
import type { Attempt } from "../core/storage";
export function LearningPath({
  history,
  range,
  requestedLevel,
}: {
  history: Attempt[];
  range: VoiceRange;
  requestedLevel?: string;
}) {
  const progress = LEVELS.map((level) => levelProgress(level, history, range));
  const current = progress.findIndex((p) => !p.passed);
  const finished = progress.filter((p) => p.passed).length;
  const activeStep = useRef<HTMLLIElement>(null);
  useEffect(() => {
    const step = activeStep.current;
    if (
      current > 0 &&
      step &&
      step.getBoundingClientRect().bottom > window.innerHeight - 100
    )
      step.scrollIntoView({ block: "start" });
  }, [current]);
  return (
    <section className="path-page page-enter">
      <div className="page-heading">
        <div>
          <h1>Din vej til tonen.</h1>
          <p>
            {finished} af {LEVELS.length} niveauer bestået ·{" "}
            {noteName(range.low)}–{noteName(range.high)}
          </p>
        </div>
      </div>
      <div
        className="path-overview"
        role="progressbar"
        aria-label="Beståede niveauer"
        aria-valuemin={0}
        aria-valuemax={LEVELS.length}
        aria-valuenow={finished}
      >
        {progress.map((p, i) => (
          <span className={p.passed ? "done" : ""} key={i} />
        ))}
      </div>
      {requestedLevel && (
        <p className="notice" role="status">
          Gennemfør de tidligere niveauer for at åbne dette.
        </p>
      )}
      {current < 0 && (
        <p className="path-complete">
          Alle niveauer er bestået. Træn dem igen, eller vælg frit blandt
          øvelserne.
        </p>
      )}
      <ol className="learning-path">
        {LEVELS.map((level, index) => {
          const p = progress[index],
            active = index === current,
            unlocked = levelUnlocked(index, history, range);
          return (
            <li
              key={level.id}
              ref={active ? activeStep : undefined}
              aria-current={active ? "step" : undefined}
              className={`path-step ${active ? "active" : p.passed ? "passed" : "locked"}`}
            >
              <div className="path-marker" aria-hidden="true">
                {p.passed ? (
                  <Check size={18} />
                ) : unlocked ? (
                  index + 1
                ) : (
                  <LockKeyhole size={15} />
                )}
              </div>
              <div className="path-content">
                <div className="path-title">
                  <span>
                    Niveau {index + 1}
                    {p.passed ? " · Bestået" : active ? " · Du er her" : ""}
                  </span>
                  <h2>{level.title}</h2>
                </div>
                <p>{level.description}</p>
                {active && (
                  <>
                    <ul className="level-skills">
                      {level.exercises.map((id) => (
                        <li key={id}>
                          <span>{exerciseById(id).title}</span>
                          <span
                            role="img"
                            aria-label={`${Math.min(REQUIRED_PASSES, p.passes[id].size)} af ${REQUIRED_PASSES} godkendt`}
                          >
                            {Array.from({ length: REQUIRED_PASSES }, (_, i) => (
                              <i
                                key={i}
                                className={i < p.passes[id].size ? "done" : ""}
                              />
                            ))}
                          </span>
                        </li>
                      ))}
                    </ul>
                    <p className="level-target">
                      80 point · 90 % dækning · højst 25 cents
                    </p>
                    <a className="primary full" href={`#niveau/${level.id}`}>
                      {p.completed
                        ? `Fortsæt niveau ${index + 1}`
                        : `Start niveau ${index + 1}`}{" "}
                      <ArrowRight size={17} />
                    </a>
                    <span className="level-progress-caption">
                      {p.completed} af {p.total} forløb godkendt
                    </span>
                  </>
                )}
                {p.passed && (
                  <a
                    className="text-button path-revisit"
                    href={`#niveau/${level.id}`}
                  >
                    Træn niveauet igen <ArrowRight size={14} />
                  </a>
                )}
              </div>
            </li>
          );
        })}
      </ol>
      <details className="help-details level-rules">
        <summary>Sådan består du et niveau</summary>
        <div>
          <p>
            To forskellige, nye forløb i hver af niveauets tre øvelsestyper.
            Hvert forløb kræver mindst 80 point, mindst 90 % tonedækning og
            højst 25 cents gennemsnitlig afvigelse.
          </p>
          <p>
            Kun dit første gennemførte forsøg på de nye toner kan tælle. Prøv
            igen er fri øvelse; Næste øvelse giver nye toner. Dine godkendte
            forløb gemmes undervejs.
          </p>
          <p>
            Fremdriften hører til dit valgte register. Skifter du register,
            vises fremdriften for det register. Klaverstøtte kræver
            hovedtelefoner.
          </p>
        </div>
      </details>
      <a className="path-free-link" href="#oevelser">
        Vælg frit blandt alle øvelser <ArrowRight size={16} />
      </a>
    </section>
  );
}
