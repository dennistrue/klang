import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Pause, Play, Check, Volume2, X } from "./Icons";
import { AudioEngine, audioError } from "../core/audio";
import {
  stepById,
  stepExercise,
  qualifiesForStep,
  CURRICULUM_VERSION,
} from "../core/curriculum";
import { completedTasks, planCues, planSeconds } from "../core/plans";
import type { SessionPlan } from "../core/plans";
import { scoreAttempt, comparisonKey, SCORING_VERSION } from "../core/scoring";
import type { PitchFrame } from "../core/scoring";
import { loadHistory, saveAttempt } from "../core/storage";
import { GENERATOR_VERSION, sequenceName } from "../core/practice";
import type { SessionPosition } from "../core/session";
import { effectiveSync } from "../core/sync";
import { useAudioSync } from "../hooks/useAudioSync";
import { useMonitoring } from "../hooks/useMonitoring";
import { MonitoringControls } from "./MonitoringControls";
import { PitchLane } from "./PitchLane";
import { SkillIcon, skillColors, skillLaneColors } from "./SkillIcon";
import { measuredPrecision, PRECISION_BANDS } from "../core/reflection";

export function SessionPlayer({
  plan,
  onExit,
  onSaved,
}: {
  plan: SessionPlan;
  onExit: () => void;
  onSaved: () => void;
}) {
  const [engine] = useState(() => new AudioEngine());
  const [history, setHistory] = useState(() => loadHistory().attempts);
  const [hidePitch, setHidePitch] = useState(
    () =>
      loadHistory().attempts.find(
        (a) => a.practice?.curriculum?.session === plan.id,
      )?.visualFeedback === "after",
  );
  const [reflect, setReflect] = useState(hidePitch);
  const [revealed, setRevealed] = useState(false);
  const [estimate, setEstimate] = useState<number | null>(null);
  const [status, setStatus] = useState<
    "ready" | "loading" | "running" | "paused" | "done"
  >(() =>
    completedTasks(plan, loadHistory().attempts).size === plan.tasks.length
      ? "done"
      : "ready",
  );
  const [error, setError] = useState(""),
    [position, setPosition] = useState<SessionPosition | null>(null),
    [frames, setFrames] = useState<PitchFrame[]>([]);
  const [activeTask, setActiveTask] = useState(plan.tasks[0]),
    [replaying, setReplaying] = useState<string | null>(null);
  const recordings = useRef(new Map<string, Blob>()),
    epoch = useRef(0),
    state = useRef(status);
  state.current = status;
  const sync = useAudioSync(),
    monitor = useMonitoring();
  const done = completedTasks(plan, history),
    remaining = plan.tasks.filter((t) => !done.has(t.id));
  const supported = remaining.some(
    (t) => stepExercise(stepById(t.step)!).accompanied,
  );
  const step = stepById(activeTask.step)!;
  const active = status === "running" || status === "loading";
  function pause(message = "") {
    epoch.current++;
    engine.stop();
    setError(message);
    setStatus("paused");
    setReplaying(null);
  }
  useEffect(() => {
    const hidden = () => {
      if (
        document.hidden &&
        (state.current === "running" || state.current === "loading")
      )
        pause("Session paused. The unfinished attempt will restart.");
    };
    document.addEventListener("visibilitychange", hidden);
    return () => {
      epoch.current++;
      engine.close();
      document.removeEventListener("visibilitychange", hidden);
    };
  }, [engine]);
  useEffect(() => {
    engine.setMonitoring(
      active && monitor.enabled && monitor.headphones ? monitor.level : 0,
    );
  }, [engine, active, monitor.enabled, monitor.headphones, monitor.level]);
  async function start() {
    const tasks = plan.tasks.filter(
      (t) => !completedTasks(plan, loadHistory().attempts).has(t.id),
    );
    if (!tasks.length) {
      setStatus("done");
      return;
    }
    if (supported && !monitor.headphones) return;
    const run = ++epoch.current;
    const frameLists = new Map<number, PitchFrame[]>();
    const usedSync = effectiveSync(sync),
      usedMonitor = monitor.enabled && monitor.headphones;
    setError("");
    setStatus("loading");
    setFrames([]);
    setPosition(null);
    setActiveTask(tasks[0]);
    try {
      await engine.session(
        planCues(tasks),
        {
          position: (p) => {
            if (run !== epoch.current) return;
            setPosition(p);
            setActiveTask(tasks[p.index]);
            setFrames(frameLists.get(p.index) || []);
            setStatus("running");
          },
          frame: (i, f) => {
            if (run !== epoch.current) return;
            frameLists.set(i, [...(frameLists.get(i) || []), f]);
          },
          result: (i, frames, blob) => {
            if (run !== epoch.current) return;
            const task = tasks[i],
              s = stepById(task.step)!,
              ex = stepExercise(s);
            const existing = loadHistory();
            if (completedTasks(plan, existing.attempts).has(task.id)) return;
            try {
              const next = saveAttempt({
                id: crypto.randomUUID(),
                date: new Date().toISOString(),
                exerciseId: ex.id,
                key: `${comparisonKey(ex, task.targets, usedMonitor, usedSync)}:skill${CURRICULUM_VERSION}:${s.id}${hidePitch ? ":no-visual" : ""}`,
                notes: sequenceName(task.targets),
                version: SCORING_VERSION,
                monitoring: usedMonitor,
                visualFeedback: hidePitch ? "after" : undefined,
                sync: usedSync.enabled ? usedSync : undefined,
                practice: {
                  mode: "varied",
                  range: plan.range,
                  generator: GENERATOR_VERSION,
                  curriculum: {
                    step: s.id,
                    tier: s.tier,
                    version: CURRICULUM_VERSION,
                    session: plan.id,
                    task: task.id,
                    source: plan.kind,
                  },
                },
                metrics: scoreAttempt(ex, task.targets, frames),
              });
              recordings.current.set(task.id, blob);
              setHistory(next);
              onSaved();
            } catch (e) {
              pause(audioError(e));
            }
          },
          done: () => {
            if (run === epoch.current) {
              setStatus("done");
              setPosition(null);
              onSaved();
            }
          },
          fail: (message) => {
            if (run === epoch.current) pause(message);
          },
        },
        { sync: usedSync, monitorLevel: usedMonitor ? monitor.level : 0 },
      );
    } catch (e) {
      if (run === epoch.current) pause(audioError(e));
    }
  }
  const title =
    plan.kind === "daily"
      ? "Today’s practice"
      : `${stepById(plan.tasks[0].step)!.title} · level ${stepById(plan.tasks[0].step)!.tier}`;
  const results = history.filter(
    (a) => a.practice?.curriculum?.session === plan.id,
  );
  const avg = results.length
    ? Math.round(
        results.reduce((sum, a) => sum + a.metrics.score, 0) / results.length,
      )
    : 0;
  const precision = measuredPrecision(results.map((a) => a.metrics));
  const phase = position?.phase;
  const phaseTitle =
    status === "loading"
      ? "Getting the audio ready …"
      : phase === "reference"
        ? "Listen to the piano"
        : phase === "prepare"
          ? "Your turn soon"
          : phase === "singing"
            ? "Sing the notes"
            : phase === "finished"
              ? "Gathering your results"
              : phase === "rest"
                ? "Take a relaxed breath"
                : "Get ready";
  async function replay(task: string) {
    const blob = recordings.current.get(task);
    if (!blob) return;
    setReplaying(task);
    setError("");
    try {
      await engine.replay(
        blob,
        () => {},
        () => setReplaying(null),
        (m) => {
          setError(m);
          setReplaying(null);
        },
      );
    } catch (e) {
      setError(audioError(e));
      setReplaying(null);
    }
  }
  return (
    <main
      className={`session-screen ${active ? "is-playing" : ""}`}
      style={
        {
          "--skill-color": skillColors[step.family],
          "--lane-color": skillLaneColors[step.family],
        } as React.CSSProperties
      }
    >
      <header className="session-top">
        <button
          className="icon-button"
          aria-label="Exit session"
          onClick={() => {
            engine.stop();
            onExit();
          }}
        >
          <X size={23} />
        </button>
        <span>{title}</span>
        <span>
          {done.size}/{plan.tasks.length}
        </span>
      </header>
      <div
        className="session-progress"
        role="progressbar"
        aria-label="Completed attempts"
        aria-valuemin={0}
        aria-valuemax={plan.tasks.length}
        aria-valuenow={done.size}
      >
        <i style={{ width: `${(done.size / plan.tasks.length) * 100}%` }} />
      </div>
      {error && (
        <p className="notice" role="alert">
          {error}
        </p>
      )}
      {active ? (
        <>
          <div className="session-cue">
            <span className="eyebrow">
              {step.title} · LEVEL {step.tier}
            </span>
            <h1 aria-live="off">{phaseTitle}</h1>
            <p>
              {phase === "singing"
                ? stepExercise(step).accompanied
                  ? "Follow the piano with your voice"
                  : "Follow the notes with your voice"
                : phase === "rest"
                  ? "The next reference starts automatically"
                  : "Notes reach the line from the right"}
            </p>
          </div>
          <div
            className={`session-stage phase-${phase}`}
            data-phase={phase || "loading"}
            data-task={activeTask.id}
          >
            <PitchLane
              tall={window.innerWidth < 761 && window.innerHeight > 650}
              rhythmOnly={hidePitch}
              targets={activeTask.targets}
              frames={phase === "singing" || phase === "rest" ? frames : []}
              time={position?.time ?? -2}
              inputDelayMs={
                phase === "singing" ? effectiveSync(sync).inputMs : 0
              }
            />
          </div>
          <footer className="session-bottom">
            <span>
              {position
                ? `${Math.max(0, Math.ceil((position.total - position.elapsed) / 60))} min left`
                : "Starting microphone and piano"}{" "}
            </span>
            <button className="secondary" onClick={() => pause()}>
              <Pause size={18} /> Pause
            </button>
          </footer>
        </>
      ) : status === "done" && reflect && !revealed ? (
        <section className="session-summary page-enter reflection-screen">
          <span className="eyebrow">TRUST YOUR OWN EARS</span>
          <h1>How close were you to the notes?</h1>
          <p>
            Think about the whole session. Make your assessment before seeing
            the measurement.
          </p>
          <div
            className="reflection-choices"
            role="group"
            aria-label="Your assessment of accuracy"
          >
            {PRECISION_BANDS.map((label, i) => (
              <button
                key={label}
                className="secondary"
                aria-pressed={estimate === i}
                onClick={() => setEstimate(i)}
              >
                {label}
              </button>
            ))}
          </div>
          <button
            className="primary"
            disabled={estimate === null}
            onClick={() => setRevealed(true)}
          >
            See my result
          </button>
          <button
            className="text-button"
            onClick={() => {
              setEstimate(null);
              setRevealed(true);
            }}
          >
            I’m not sure — show my result
          </button>
        </section>
      ) : status === "done" ? (
        <section className="session-summary page-enter">
          <span className="completion-seal">
            <Check size={34} />
          </span>
          <h1>Nicely sung.</h1>
          <p>
            {results.length} attempts saved. Your results also count on the
            path.
          </p>
          <div className="session-score">
            <strong>{avg}</strong>
            <span>average / 100</span>
          </div>
          {reflect && revealed && (
            <div className="reflection-result">
              <p>
                Your assessment:{" "}
                <strong>
                  {estimate === null ? "Not sure" : PRECISION_BANDS[estimate]}
                </strong>
              </p>
              <p>
                {precision ? (
                  <>
                    Measured accuracy:{" "}
                    <strong>{PRECISION_BANDS[precision.band]}</strong> ·{" "}
                    {Math.round(precision.cents)} cents on average.
                  </>
                ) : (
                  "Too little voice was measured to compare your assessment with your accuracy."
                )}
              </p>
              <p className="small muted">
                Very close: at most 25 cents. Fairly close: at most 75 cents.
                Your assessment does not change your singing score. Listen to
                your recordings below.
              </p>
            </div>
          )}
          <div className="session-results">
            {results.map((a, i) => {
              const s = stepById(a.practice!.curriculum!.step)!;
              const task = a.practice!.curriculum!.task;
              return (
                <div key={a.id}>
                  <SkillIcon
                    family={s.family}
                    exerciseId={s.exerciseId}
                    size={28}
                  />
                  <span>
                    <strong>
                      {s.title} {s.tier}
                    </strong>
                    <small>{a.notes}</small>
                  </span>
                  <b>{a.metrics.score}</b>
                  {qualifiesForStep(s, a.metrics) && (
                    <Check size={16} aria-label="Passed" />
                  )}
                  {recordings.current.has(task) && (
                    <button
                      className="icon-button"
                      disabled={!!replaying}
                      aria-label={`Hear attempt ${i + 1}`}
                      onClick={() => void replay(task)}
                    >
                      <Volume2 size={20} />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
          <p className="small muted">
            Recordings are available only while you stay on this page. Scores
            and measurements are saved on your device.
          </p>
          <button className="primary" onClick={onExit}>
            Back to{" "}
            {plan.kind === "daily"
              ? "today"
              : plan.kind === "path"
                ? "the path"
                : "exercises"}
          </button>
        </section>
      ) : (
        <section className="session-intro page-enter">
          <span className="skill-emblem">
            <SkillIcon
              exerciseId={stepById(remaining[0]?.step || step.id)!.exerciseId}
              family={stepById(remaining[0]?.step || step.id)!.family}
              size={56}
            />
          </span>
          <span className="eyebrow">
            {status === "paused" ? "PAUSE" : "ONE FLOWING SESSION"}
          </span>
          <h1>{title}</h1>
          <p>
            {status === "paused"
              ? "Completed attempts are saved. The next attempt starts with the reference again."
              : "Listen. Sing. Let the next note come to you."}
          </p>
          <div className="session-facts">
            <span>{remaining.length} sequences</span>
            <span>
              About {Math.max(1, Math.round(planSeconds(remaining) / 60))} min
            </span>
            <span>New notes every time</span>
          </div>
          {plan.kind !== "daily" && <p>{stepExercise(step).instruction}</p>}
          {supported && (
            <label className="headphones-check">
              <input
                type="checkbox"
                checked={monitor.headphones}
                onChange={(e) => monitor.setHeadphones(e.target.checked)}
              />{" "}
              I’m wearing headphones for piano support
            </label>
          )}
          <button
            className="primary"
            onClick={() => void start()}
            disabled={supported && !monitor.headphones}
          >
            <Play size={19} fill="currentColor" />
            {done.size || status === "paused"
              ? "Resume session"
              : "Start session"}
          </button>
          <details className="help-details session-options">
            <summary>Train your own ear</summary>
            <label className="practice-choice">
              <input
                type="checkbox"
                checked={hidePitch}
                disabled={done.size > 0}
                onChange={(e) => {
                  setHidePitch(e.target.checked);
                  if (e.target.checked) setReflect(true);
                }}
              />
              <span>
                Hide pitch display
                <small>
                  See only the rhythm. Use your ears to find the note.
                </small>
              </span>
            </label>
            <label className="practice-choice">
              <input
                type="checkbox"
                checked={reflect}
                onChange={(e) => setReflect(e.target.checked)}
              />
              <span>
                Reflect before results
                <small>
                  Assess your accuracy after the session, before seeing your
                  score.
                </small>
              </span>
            </label>
            {done.size > 0 && (
              <p className="small muted">
                The display mode is locked for the rest of this session to keep
                attempts comparable.
              </p>
            )}
          </details>
          <details className="help-details session-options">
            <summary>Audio and monitoring</summary>
            <MonitoringControls compact />
            <p className="small">
              Bluetooth? Adjust <a href="#synk">audio sync in Settings</a>{" "}
              before the session. Wireless monitoring may still sound delayed.
            </p>
          </details>
          <button className="text-button" onClick={onExit}>
            <ArrowLeft size={16} /> Back
          </button>
        </section>
      )}
    </main>
  );
}
