import { useEffect, useRef } from "react";
import { Check, LockKeyhole, ArrowRight } from "./Icons";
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
          <h1>Your path to pitch.</h1>
          <p>
            {finished} of {LEVELS.length} levels passed · {noteName(range.low)}–
            {noteName(range.high)}
          </p>
        </div>
      </div>
      <div
        className="path-overview"
        role="progressbar"
        aria-label="Completed levels"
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
          Complete the earlier levels to unlock this one.
        </p>
      )}
      {current < 0 && (
        <p className="path-complete">
          All levels are complete. Revisit them or choose any exercise.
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
                    Level {index + 1}
                    {p.passed ? " · Complete" : active ? " · You are here" : ""}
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
                            aria-label={`${Math.min(REQUIRED_PASSES, p.passes[id].size)} of ${REQUIRED_PASSES} godkendt`}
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
                      80 points · 90% coverage · at most 25 cents
                    </p>
                    <a className="primary full" href={`#niveau/${level.id}`}>
                      {p.completed
                        ? `Continue level ${index + 1}`
                        : `Start level ${index + 1}`}{" "}
                      <ArrowRight size={17} />
                    </a>
                    <span className="level-progress-caption">
                      {p.completed} of {p.total} sequences passed
                    </span>
                  </>
                )}
                {p.passed && (
                  <a
                    className="text-button path-revisit"
                    href={`#niveau/${level.id}`}
                  >
                    Practise this level again <ArrowRight size={14} />
                  </a>
                )}
              </div>
            </li>
          );
        })}
      </ol>
      <details className="help-details level-rules">
        <summary>How to complete a level</summary>
        <div>
          <p>
            Two different new sequences in each of the level’s three exercise
            types. Each sequence requires at least 80 points, 90% pitch coverage
            and at most 25 cents of average deviation.
          </p>
          <p>
            Only your first completed attempt at new notes can count. Try again
            is free practice; Next exercise gives you new notes. Passed
            sequences are saved as you go.
          </p>
          <p>
            Progress belongs to your selected vocal range. Changing your range
            shows progress for that range. Piano support requires headphones.
          </p>
        </div>
      </details>
      <a className="path-free-link" href="#oevelser">
        Choose any exercise <ArrowRight size={16} />
      </a>
    </section>
  );
}
