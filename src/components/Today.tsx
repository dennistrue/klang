import { ArrowRight, Clock3 } from "./Icons";
import { completedTasks, planSeconds, PRACTICE_MINUTES } from "../core/plans";
import type { PracticeMinutes, SessionPlan } from "../core/plans";
import type { Attempt } from "../core/storage";
import { lessonLabel, stepById } from "../core/curriculum";

// Keep the playing order, including a shorter final round. The planner's
// "new" pool can include a lesson already tried earlier in the day.
function practiceRounds(
  plan: SessionPlan,
  history: Attempt[],
  completed: Set<string>,
) {
  const played = new Set(history.map((a) => a.practice?.curriculum?.step));
  const visits = new Map<string, number>();
  const rounds: {
    id: string;
    step: string;
    label: string;
    turns: number;
    done: number;
  }[] = [];
  for (const task of plan.tasks) {
    let round = rounds.at(-1);
    if (!round || round.step !== task.step) {
      const visit = (visits.get(task.step) ?? 0) + 1;
      visits.set(task.step, visit);
      const label =
        visit > 1
          ? `Round ${visit}`
          : task.purpose === "new" && played.has(task.step)
            ? "Keep practising"
            : task.reason;
      round = { id: task.id, step: task.step, label, turns: 0, done: 0 };
      rounds.push(round);
    }
    round.turns++;
    if (completed.has(task.id)) round.done++;
  }
  return rounds;
}

/** Automatic practice is just a shortcut into the path, not another destination. */
export function PracticeLauncher({
  plan,
  history,
  minutes,
  noHeadphones,
  onMinutes,
  onNoHeadphones,
  onStart,
}: {
  plan: SessionPlan;
  history: Attempt[];
  minutes: PracticeMinutes;
  noHeadphones: boolean;
  onMinutes: (minutes: PracticeMinutes) => void;
  onNoHeadphones: (value: boolean) => void;
  onStart: () => void;
}) {
  const completed = completedTasks(plan, history);
  const finished = completed.size === plan.tasks.length;
  const remaining = plan.tasks.filter((t) => !completed.has(t.id));
  const groups = practiceRounds(plan, history, completed);
  const needsHeadphones = (finished ? plan.tasks : remaining).some(
    (t) => stepById(t.step)!.aids.piano !== "none",
  );
  return (
    <section className="practice-launcher" aria-label="Automatic practice">
      <div className="practice-heading">
        <p>Your daily mix, chosen from your path.</p>
      </div>
      <div
        className="practice-duration"
        role="group"
        aria-label="Practice duration"
      >
        {PRACTICE_MINUTES.map((value) => (
          <button
            key={value}
            className="duration-option"
            aria-pressed={minutes === value}
            onClick={() => onMinutes(value)}
          >
            {value} min
          </button>
        ))}
      </div>
      <label className="no-headphones">
        <input
          type="checkbox"
          checked={noHeadphones}
          onChange={(e) => onNoHeadphones(e.target.checked)}
        />
        <span>
          No headphones<small>Skip exercises that require headphones.</small>
        </span>
      </label>
      {!noHeadphones && needsHeadphones && (
        <p className="headphones-requirement">
          Headphones required for some rounds.
        </p>
      )}
      <button className="primary" onClick={onStart}>
        {finished
          ? "Practise again"
          : completed.size
            ? "Continue practice"
            : "Start practice"}
        <ArrowRight size={19} />
      </button>
      <div className="practice-estimate">
        <Clock3 size={15} />
        <span>
          {finished
            ? "Today’s session complete"
            : `About ${Math.max(1, Math.round(planSeconds(remaining) / 60))} min${completed.size ? " remaining" : ""}`}
        </span>
        {completed.size > 0 && (
          <span>
            {completed.size}/{plan.tasks.length} complete
          </span>
        )}
      </div>
      <details className="help-details practice-mix">
        <summary>Your session mix</summary>
        <p>
          Each turn counts on your path. Your mix adapts to your unlocked
          chapters and recent results.
        </p>
        <ol>
          {groups.map(({ id, step, label, turns, done }) => (
            <li key={id}>
              <strong>{lessonLabel(stepById(step)!)}</strong>
              <span>
                {done === turns ? "Complete" : label}
                {" · "}
                {done && done < turns
                  ? `${done} of ${turns} turns complete`
                  : `${turns} ${turns === 1 ? "turn" : "turns"}`}
              </span>
            </li>
          ))}
        </ol>
      </details>
    </section>
  );
}

export function DailyPracticeCard({
  plan,
  history,
  onOpen,
}: {
  plan: SessionPlan;
  history: Attempt[];
  onOpen: () => void;
}) {
  const completed = completedTasks(plan, history),
    finished = completed.size === plan.tasks.length;
  return (
    <button
      className="daily-practice-card"
      aria-label="Daily practice"
      onClick={onOpen}
    >
      <Clock3 size={25} />
      <span>
        <strong>Daily practice</strong>
        <small>
          {finished
            ? "A new mix, whenever you’re ready."
            : completed.size
              ? "Continue your saved session."
              : "Choose a mix of 5–20 minutes."}
        </small>
      </span>
      <ArrowRight size={20} />
    </button>
  );
}
