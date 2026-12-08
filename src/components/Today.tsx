import { ArrowRight, Clock3, Headphones, Check } from "./Icons";
import { DailyArtwork } from "./Brand";
import { completedTasks, planSeconds } from "../core/plans";
import type { SessionPlan } from "../core/plans";
import type { Attempt } from "../core/storage";
import { currentStep, skillProgress, stepById } from "../core/curriculum";
import { SkillIcon, skillColors } from "./SkillIcon";
export function Today({
  plan,
  history,
  headphones,
  onHeadphones,
  onStart,
}: {
  plan: SessionPlan;
  history: Attempt[];
  headphones: boolean;
  onHeadphones: (v: boolean) => void;
  onStart: () => void;
}) {
  const completed = completedTasks(plan, history),
    next = currentStep(history, plan.range, headphones),
    progress = skillProgress(next, history, plan.range);
  const groups = plan.tasks
    .filter((t, i) => !i || t.step !== plan.tasks[i - 1].step)
    .map((t) => ({ task: t, step: stepById(t.step)! }));
  const finished = completed.size === plan.tasks.length;
  return (
    <section className="today-page page-enter">
      <div className="today-greeting">
        <span className="eyebrow">YOUR STORY STARTS WITH A NOTE.</span>
        <h1>
          Your voice.
          <br />
          Your story.
        </h1>
        <p>One small step. A little more you.</p>
      </div>
      <section className="daily-card">
        <DailyArtwork />
        <div className="daily-meta">
          <Clock3 size={16} /> About {Math.round(planSeconds(plan.tasks) / 60)}{" "}
          min<span>{groups.length} short rounds</span>
        </div>
        <h2>
          {finished ? "Today’s practice, complete." : "Your practice today"}
        </h2>
        <p>
          {finished
            ? "Well done. Continue along the path or practise freely."
            : "A mix of precision, steadiness and new challenges. Shaped by your recent attempts."}
        </p>
        {completed.size > 0 && (
          <div className="daily-completion">
            <span>
              {completed.size} of {plan.tasks.length} sequences
            </span>
            <progress max={plan.tasks.length} value={completed.size} />
          </div>
        )}
        <button className="primary" onClick={onStart}>
          {finished
            ? "See today’s results"
            : completed.size
              ? "Continue today’s practice"
              : "Start today’s practice"}
          {finished ? <Check size={19} /> : <ArrowRight size={19} />}
        </button>
      </section>
      <label className="daily-headphones">
        <Headphones size={18} />
        <span>Include piano support with headphones</span>
        <input
          type="checkbox"
          checked={headphones}
          onChange={(e) => onHeadphones(e.target.checked)}
        />
      </label>
      {headphones && (
        <p className="small muted">
          Piano exercises also earn scores and path progress. Use headphones so
          the piano is not measured as your voice.
        </p>
      )}
      <section className="daily-outline">
        <h2>Today’s focus</h2>
        <div className="daily-skills">
          {[...new Set(plan.tasks.map((t) => t.step))].map((id) => {
            const s = stepById(id)!;
            return (
              <span
                key={id}
                style={
                  {
                    "--skill-color": skillColors[s.family],
                  } as React.CSSProperties
                }
              >
                <SkillIcon
                  family={s.family}
                  exerciseId={s.exerciseId}
                  size={24}
                />
                {s.title} {s.tier}
              </span>
            );
          })}
        </div>
        <details className="help-details">
          <summary>Why this mix?</summary>
          <p>
            We use up to ten recent attempts at the same level and in your
            range. Accuracy, stability and onset help choose the focus. With
            little history, you get a balanced foundation session. Notes vary,
            and today’s plan is saved so you can continue later.
          </p>
          <ol>
            {groups.map(({ task, step }, i) => (
              <li key={task.id}>
                <strong>
                  {i + 1}. {step.title} {step.tier}
                </strong>{" "}
                — {task.reason}
              </li>
            ))}
          </ol>
        </details>
      </section>
      <a className="next-step-card" href="#sti">
        <span
          className="mini-skill"
          style={{ color: skillColors[next.family] }}
        >
          <SkillIcon family={next.family} exerciseId={next.exerciseId} />
        </span>
        <span>
          <small>NEXT ON YOUR PATH</small>
          <strong>
            {next.title} · level {next.tier}
          </strong>
          <small>{progress.completed}/3 sequences passed</small>
        </span>
        <ArrowRight size={21} />
      </a>
    </section>
  );
}
