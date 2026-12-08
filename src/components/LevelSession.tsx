import { useState } from "react";
import { X, Check } from "./Icons";
import {
  LEVELS,
  LEVEL_PROTOCOL,
  levelProgress,
  nextLevelTask,
} from "../core/levels";
import type { Level } from "../core/levels";
import type { VoiceRange } from "../core/exercises";
import type { Attempt } from "../core/storage";
import { GENERATOR_VERSION } from "../core/practice";
import { Lesson } from "./Lesson";
export function LevelSession({
  level,
  range,
  history,
  onSaved,
  onExit,
  onNext,
  onHistory,
}: {
  level: Level;
  range: VoiceRange;
  history: Attempt[];
  onSaved: () => void;
  onExit: () => void;
  onNext: (id: string) => void;
  onHistory: (id: string) => void;
}) {
  const [review] = useState(() => levelProgress(level, history, range).passed);
  const [task, setTask] = useState(() =>
    nextLevelTask(
      review ? { ...level, exercises: [level.exercises[0]] } : level,
      history,
      range,
      undefined,
      review,
    ),
  );
  const [taskIndex, setTaskIndex] = useState(0);
  const [finished, setFinished] = useState(false);
  const progress = levelProgress(level, history, range);
  const number = LEVELS.indexOf(level) + 1;
  const next = LEVELS[number];
  if (finished)
    return (
      <div className="lesson level-summary">
        <header className="lesson-header">
          <button
            className="icon-button"
            onClick={onExit}
            aria-label="Back to the learning path"
          >
            <X size={25} />
          </button>
          <span>Level {number}</span>
        </header>
        <main className="lesson-main">
          <div className="lesson-heading">
            <div className="level-success-mark">
              <Check size={26} />
            </div>
            <h1>{review ? "Nicely practised" : "Level complete"}</h1>
            <p>{level.title}</p>
          </div>
          <p className="level-summary-copy">
            {review
              ? "You have revisited the level’s three skills."
              : "Two different sequences passed in each of the three exercise types."}
          </p>
        </main>
        <footer className="lesson-footer">
          {next && (
            <button className="primary full" onClick={() => onNext(next.id)}>
              Continue to level {number + 1}
            </button>
          )}
          <button
            className={next ? "text-button" : "primary full"}
            onClick={onExit}
          >
            See your learning path
          </button>
        </footer>
      </div>
    );
  return (
    <Lesson
      key={taskIndex}
      context={{
        mode: "varied",
        range,
        generator: GENERATOR_VERSION,
        level: { id: level.id, protocol: LEVEL_PROTOCOL, firstAttempt: true },
      }}
      session={{
        label: `Level ${number}`,
        completed: progress.completed,
        total: progress.total,
        continueLabel: review
          ? taskIndex >= 5
            ? "Finish revisit"
            : "Next exercise"
          : undefined,
      }}
      exercise={task.exercise}
      targets={task.targets}
      roundIndex={0}
      history={history}
      onSaved={onSaved}
      onExit={onExit}
      onHistory={() => onHistory(task.exercise.id)}
      onContinue={() => {
        if ((!review && progress.passed) || (review && taskIndex >= 5)) {
          setFinished(true);
          window.scrollTo(0, 0);
          return;
        }
        setTask(
          nextLevelTask(
            review
              ? {
                  ...level,
                  exercises: [
                    level.exercises[(taskIndex + 1) % level.exercises.length],
                  ],
                }
              : level,
            history,
            range,
            task.exercise.id,
            review,
          ),
        );
        setTaskIndex((n) => n + 1);
        window.scrollTo(0, 0);
      }}
    />
  );
}
