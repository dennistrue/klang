import { useMemo, useState } from "react";
import type { Attempt } from "../core/storage";
import {
  isFirstMatch,
  lessonLabel,
  pathProgress,
  qualifyingAttempt,
  stepById,
} from "../core/curriculum";
import type { SessionPlan } from "../core/plans";
import { MATCH_SECONDS } from "../core/pitchGoal";
import {
  durationLabel,
  timeOnTarget,
  turnFeedback,
  starterHelp,
} from "../core/feedback";
import {
  ArrowRight,
  Check,
  Mic,
  Music2,
  RotateCcw,
  Square,
  Volume2,
} from "./Icons";
import { SkillIcon } from "./SkillIcon";
import { LessonGoal } from "./LessonGoal";
import { GameMeasurements } from "./GameStage";

export function TurnResult({
  result,
  hidden,
}: {
  result?: Attempt;
  hidden: boolean;
}) {
  if (!result || hidden)
    return (
      <div className="turn-result">
        <strong>{hidden ? "Turn complete" : "Listening…"}</strong>
        <p>
          {hidden
            ? "Check your pitch after the session."
            : "Finishing the measurement."}
        </p>
      </div>
    );
  const { title, detail, hit } = turnFeedback(result);
  return (
    <div
      key={result.id}
      className={`turn-result ${hit ? "turn-hit" : ""}`}
      role="status"
    >
      <span className="turn-seal">
        {hit ? <Check size={36} /> : <Music2 size={32} />}
      </span>
      <strong>{title}</strong>
      <p>{detail}</p>
    </div>
  );
}

function FirstGoal({ seconds }: { seconds: number }) {
  const value = Math.min(1, seconds / MATCH_SECONDS);
  const label = durationLabel(seconds);
  return (
    <div className="first-goal">
      <div>
        <strong>{label}</strong>
        <span>best time on target</span>
        <span>Goal · {durationLabel(MATCH_SECONDS)}</span>
      </div>
      <div
        className="match-goal"
        role="progressbar"
        aria-label="Best time on target"
        aria-valuenow={Math.round(value * 100)}
        aria-valuetext={`${label} on target. Goal ${durationLabel(MATCH_SECONDS)}.`}
      >
        <span>
          <i style={{ width: value * 100 + "%" }} />
        </span>
      </div>
    </div>
  );
}

export type Replay = { task: string; kind: "voice" | "reference" };

export function SessionSummary({
  plan,
  history,
  recordings,
  replaying,
  onReplay,
  onExit,
  onLesson,
  onRepeat,
}: {
  plan: SessionPlan;
  history: Attempt[];
  recordings: Map<string, Blob>;
  replaying: Replay | null;
  onReplay: (value: Replay) => void;
  onExit: () => void;
  onLesson: (id: string) => void;
  onRepeat: () => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const {
    results,
    gains,
    opened,
    next,
    completedPath,
    progress,
    initiallyPassed,
  } = useMemo(() => {
    // Removed games can share a session ID with a resumed plan. Those
    // attempts stay in history only and must not enter this summary.
    const ids = new Set(plan.tasks.map((t) => t.id));
    const results = history.filter((a) => {
      const c = a.practice?.curriculum;
      return c?.session === plan.id && ids.has(c.task) && stepById(c.step);
    });
    const old = pathProgress(
      history.filter((a) => a.practice?.curriculum?.session !== plan.id),
      plan.range,
    );
    const now = pathProgress(history, plan.range);
    const gains = now.steps.filter(
      (x, i) => x.progress.medal !== old.steps[i].progress.medal,
    );
    const opened = now.chapters.filter(
      (c, i) => c.open && !old.chapters[i].open && c.required > 0,
    );
    return {
      results,
      gains,
      opened,
      next: now.focus?.step,
      initiallyPassed: old.steps.find((x) => x.step.id === plan.tasks[0].step)
        ?.progress.passed,
      progress: now.steps.find((x) => x.step.id === plan.tasks[0].step)!
        .progress,
      completedPath: !old.complete && now.complete,
    };
  }, [plan, history]);
  const step = stepById(plan.tasks[0].step)!;
  const daily = plan.kind === "daily";
  const first = !daily && isFirstMatch(step) && !initiallyPassed;
  const avg = Math.round(
    results.reduce((sum, a) => sum + a.metrics.score, 0) /
      Math.max(1, results.length),
  );
  const hits = results.filter((a) =>
    qualifyingAttempt(stepById(a.practice!.curriculum!.step)!, a),
  ).length;
  const noPitch = results.every((a) => a.metrics.coverage === 0);
  const timed =
    first && !noPitch && results.some((a) => timeOnTarget(a) !== undefined);
  const best = Math.max(0, ...results.map((a) => timeOnTarget(a) ?? 0));
  const topScore = Math.max(0, ...results.map((a) => a.metrics.score));
  const bestAttempt = [...results]
    .filter((a) => a.metrics.coverage > 0)
    .sort(
      (a, b) =>
        (first ? (timeOnTarget(b) ?? 0) - (timeOnTarget(a) ?? 0) : 0) ||
        b.metrics.score - a.metrics.score,
    )[0];
  const advice = bestAttempt && turnFeedback(bestAttempt);
  const help = first && !hits ? starterHelp(results) : null;
  const retry = !daily && (!hits || !progress.passed);
  const long = results.length > 8;
  return (
    <section className="session-summary page-enter">
      <div className="result-lead">
        <span
          className={`completion-seal ${noPitch ? "silent" : hits ? "achieved" : ""}`}
        >
          {noPitch ? (
            <Mic size={30} />
          ) : hits ? (
            <Check size={32} />
          ) : (
            <Music2 size={32} />
          )}
        </span>
        <div>
          <span className="eyebrow">
            {results.length} {results.length === 1 ? "TURN" : "TURNS"} SAVED
          </span>
          <h1>
            {noPitch
              ? "No pitch detected"
              : completedPath
                ? "Path complete!"
                : first && hits
                  ? "You found it!"
                  : timed && best >= MATCH_SECONDS / 2
                    ? "Almost there!"
                    : hits
                      ? "Nicely sung."
                      : "Practice complete"}
          </h1>
        </div>
      </div>
      {timed ? (
        <FirstGoal seconds={best} />
      ) : (
        <div className="session-score">
          <div>
            <strong>{avg}</strong>
            <span>average / 100</span>
          </div>
          <div>
            <strong>
              {hits}/{results.length}
            </strong>
            <span>bronze-level turns</span>
          </div>
        </div>
      )}
      {noPitch ? (
        <p className="result-tip">
          Try a clear “ah” with your phone 20–30 cm away.{" "}
          <a href="#indstillinger/mic">Check your microphone</a>
        </p>
      ) : help ? (
        <p className="result-tip">
          {help.message} <a href={help.href}>{help.label}</a>
        </p>
      ) : first && !hits ? (
        <p className="result-tip">
          {best > 0 ? (
            "Stay on the note for 1 second in one turn. Small breaks are fine."
          ) : (
            <>
              {advice?.detail} <a href="#registertest/path">Check your range</a>
            </>
          )}
        </p>
      ) : !daily && !hits && advice ? (
        <p className="result-tip">
          {advice.title}. {advice.detail}
        </p>
      ) : null}
      {(gains.length > 0 || opened.length > 0) && (
        <div className="path-gains" aria-live="polite">
          {opened.map((c) => (
            <p key={c.id}>
              <strong>Chapter {c.id + 1} unlocked</strong> · {c.title}
            </p>
          ))}
          {gains.map((g) => (
            <p key={g.step.id}>
              <strong className={`medal-text ${g.progress.medal}`}>
                {g.progress.medal}
              </strong>{" "}
              earned · {lessonLabel(g.step)}
            </p>
          ))}
        </div>
      )}
      {!daily && !noPitch && !first && !gains.length && (
        <LessonGoal step={step} progress={progress} range={plan.range} />
      )}
      <div className="result-actions">
        {retry ? (
          <button className="primary" onClick={onRepeat}>
            <RotateCcw size={19} /> Try again
          </button>
        ) : next && !daily ? (
          <button className="primary" onClick={() => onLesson(next.id)}>
            Next · {next.title} {next.tier} <ArrowRight size={18} />
          </button>
        ) : null}
        <button
          className={daily || (!next && !retry) ? "primary" : "secondary"}
          onClick={onExit}
        >
          Back to the path
        </button>
      </div>
      {first && !hits && !noPitch && step.id === "match-1" && (
        <button
          className="text-button assisted-link"
          onClick={() => onLesson("support-1")}
        >
          Try with support · Headphones required <ArrowRight size={17} />
        </button>
      )}
      <div className="review-heading">
        <h2>Listen back</h2>
        <span>
          <Music2 size={16} /> Reference
        </span>
        <span>
          <Volume2 size={16} /> You
        </span>
      </div>
      {timed && (
        <p className="review-scores">
          Scores cover the whole turn.
          <br />
          Best {topScore}/100 · Average {avg}/100
        </p>
      )}
      <div className="session-results">
        {results
          .slice(0, long && !expanded ? 5 : results.length)
          .map((a, i) => {
            const s = stepById(a.practice!.curriculum!.step)!;
            const task = a.practice!.curriculum!.task;
            const hit = qualifyingAttempt(s, a);
            const time = timeOnTarget(a);
            const timeGoal = isFirstMatch(s) && time !== undefined;
            const check = hit && <Check size={15} aria-label="Passed" />;
            return (
              <div key={a.id}>
                <SkillIcon
                  family={s.family}
                  exerciseId={s.exerciseId}
                  size={28}
                />
                <span className="session-result-copy">
                  <strong>
                    {daily
                      ? `${s.title} ${s.tier}${s.aids.piano !== "none" ? " · Support" : s.aids.selfCheck ? " · By ear" : ""}`
                      : a.notes}
                  </strong>
                  {daily && <small>{a.notes}</small>}
                  {timeGoal ? (
                    <small className="turn-time">
                      {check}
                      {durationLabel(time)} on target
                    </small>
                  ) : (
                    !daily && (
                      <small>
                        {a.metrics.coverage === 0
                          ? "No pitch detected"
                          : turnFeedback(a).detail}
                      </small>
                    )
                  )}
                  {a.game && <GameMeasurements result={a.game} />}
                </span>
                <b className="turn-score">
                  {!timeGoal && check}
                  {a.metrics.score}
                </b>
                {(["reference", "voice"] as const).map((kind) => {
                  const playing =
                    replaying?.task === task && replaying.kind === kind;
                  const missing = kind === "voice" && !recordings.has(task);
                  return (
                    <button
                      key={kind}
                      className="icon-button"
                      disabled={missing}
                      aria-pressed={playing}
                      aria-label={
                        playing
                          ? "Stop playback"
                          : kind === "voice"
                            ? `Hear attempt ${i + 1}`
                            : `Hear reference ${i + 1}`
                      }
                      onClick={() => onReplay({ task, kind })}
                    >
                      {playing ? (
                        <Square size={18} fill="currentColor" />
                      ) : kind === "voice" ? (
                        <Volume2 size={20} />
                      ) : (
                        <Music2 size={20} />
                      )}
                    </button>
                  );
                })}
              </div>
            );
          })}
      </div>
      {long && (
        <button
          className="secondary show-turns"
          aria-expanded={expanded}
          onClick={() => setExpanded(!expanded)}
        >
          {expanded ? "Show fewer turns" : `Show all ${results.length} turns`}
        </button>
      )}
      <p className="small muted">
        Voice recordings are available until you leave this page. Scores and
        measurements stay on your device.
      </p>
    </section>
  );
}
