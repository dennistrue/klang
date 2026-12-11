import { BrandMark } from "./Brand";
import { ArrowRight, Clock3 } from "./Icons";
import { completedTasks, planSeconds, PRACTICE_MINUTES } from "../core/plans";
import type { PracticeMinutes, SessionPlan } from "../core/plans";
import type { Attempt } from "../core/storage";
import { lessonLabel, stepById } from "../core/curriculum";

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
  const groups = plan.tasks.filter(
    (t, i) => !i || t.step !== plan.tasks[i - 1].step,
  );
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
          New lessons, a chance to improve bronze and silver, and a refresher of
          earlier skills. The mix adapts to your unlocked chapters and recent
          results.
        </p>
        <ol>
          {groups.map((t) => (
            <li key={t.id}>
              <strong>{lessonLabel(stepById(t.step)!)}</strong>
              <span>{t.reason}</span>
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
      <BrandMark size={48} />
      <span>
        <strong>Daily practice</strong>
        <small>
          {finished
            ? "A new mix, whenever you’re ready."
            : completed.size
              ? "Continue your saved session."
              : "A personal mix from your path."}
        </small>
      </span>
      <ArrowRight size={20} />
    </button>
  );
}
