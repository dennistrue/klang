import { ArrowRight, Clock3, Headphones, Check } from "lucide-react";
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
        <span className="eyebrow">LIDT HVER DAG. MERE SIKKERHED.</span>
        <h1>Find din klang.</h1>
        <p>En tone ad gangen.</p>
      </div>
      <section className="daily-card">
        <div className="daily-art" aria-hidden="true">
          <i />
          <i />
          <i />
          <i />
          <i />
          <span className="daily-orbit" />
        </div>
        <div className="daily-meta">
          <Clock3 size={16} /> Ca. {Math.round(planSeconds(plan.tasks) / 60)}{" "}
          min.<span>{groups.length} små runder</span>
        </div>
        <h2>{finished ? "Dagens træning er i hus." : "Din træning i dag"}</h2>
        <p>
          {finished
            ? "Godt arbejde. Du kan fortsætte på stien eller træne frit."
            : "Et miks af præcision, ro og nye udfordringer. Tilpasset dine seneste forsøg."}
        </p>
        {completed.size > 0 && (
          <div className="daily-completion">
            <span>
              {completed.size} af {plan.tasks.length} forløb
            </span>
            <progress max={plan.tasks.length} value={completed.size} />
          </div>
        )}
        <button className="primary" onClick={onStart}>
          {finished
            ? "Se dagens resultater"
            : completed.size
              ? "Fortsæt dagens træning"
              : "Start dagens træning"}
          {finished ? <Check size={19} /> : <ArrowRight size={19} />}
        </button>
      </section>
      <label className="daily-headphones">
        <Headphones size={18} />
        <span>Med klaverstøtte i hovedtelefoner</span>
        <input
          type="checkbox"
          checked={headphones}
          onChange={(e) => onHeadphones(e.target.checked)}
        />
      </label>
      {headphones && (
        <p className="small muted">
          Klaverøvelserne giver også point og fremdrift på stien. Brug
          hovedtelefoner, så klaveret ikke bliver målt som din stemme.
        </p>
      )}
      <section className="daily-outline">
        <h2>Det øver du i dag</h2>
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
                <SkillIcon family={s.family} size={19} />
                {s.title} {s.tier}
              </span>
            );
          })}
        </div>
        <details className="help-details">
          <summary>Hvorfor dette miks?</summary>
          <p>
            Vi bruger op til ti nyere forsøg på samme niveau og i dit register.
            Præcision, stabilitet og ansats hjælper med at vælge fokus. Uden nok
            historik får du et balanceret grundpas. Tonerne varieres, og dagens
            plan gemmes, så du kan fortsætte senere.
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
          <SkillIcon family={next.family} />
        </span>
        <span>
          <small>NÆSTE SKRIDT PÅ STIEN</small>
          <strong>
            {next.title} · niveau {next.tier}
          </strong>
          <small>{progress.completed}/3 godkendte forløb</small>
        </span>
        <ArrowRight size={21} />
      </a>
    </section>
  );
}
