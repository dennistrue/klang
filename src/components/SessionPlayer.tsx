import { FollowTone } from "./FollowTone";
import { SupportSoundSelect } from "./SupportSoundSelect";
import { loadSupportSound } from "../core/audioSettings";
import { makeEvidence } from "../core/evidence";
import { useEffect, useRef, useState, useMemo } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Headphones,
  Check,
  Pause,
  Play,
  Volume2,
  X,
} from "./Icons";
import { AudioEngine, audioError } from "../core/audio";
import {
  stepById,
  stepExercise,
  isFirstMatch,
  qualifyingAttempt,
  skillProgress,
  CURRICULUM_VERSION,
  lessonProtocol,
  lessonLabel,
} from "../core/curriculum";
import {
  completedTasks,
  planCues,
  planSeconds,
  taskHasSupport,
} from "../core/plans";
import type { SessionPlan } from "../core/plans";
import { scoreAttempt, comparisonKey, SCORING_VERSION } from "../core/scoring";
import type { PitchFrame } from "../core/scoring";
import { type Attempt, loadHistory, saveAttempt } from "../core/storage";
import { GENERATOR_VERSION, sequenceName } from "../core/practice";
import type { SessionPosition } from "../core/session";
import { effectiveSync } from "../core/sync";
import { useAudioSync } from "../hooks/useAudioSync";
import { useMonitoring } from "../hooks/useMonitoring";
import { MonitoringControls } from "./MonitoringControls";
import { PitchLane } from "./PitchLane";
import { SkillIcon, skillColors, skillLaneColors } from "./SkillIcon";
import { scoreGame, GAME_INFO } from "../core/games";
import { GameStage } from "./GameStage";
import { GameTiming } from "./GameTiming";
import { LessonGoal } from "./LessonGoal";
import { SessionSummary, TurnResult, type Replay } from "./SessionSummary";
import "../games.css";

export function SessionPlayer({
  plan,
  onExit,
  onSaved,
  onRepeat,
  onLesson,
}: {
  plan: SessionPlan;
  onExit: () => void;
  onSaved: (attempts: Attempt[]) => void;
  onRepeat: () => void;
  onLesson: (step: string) => void;
}) {
  const [supportSound, setSupportSound] = useState(loadSupportSound);
  const [engine] = useState(() => new AudioEngine());
  const [warmingUp, setWarmingUp] = useState(false);
  const [history, setHistory] = useState(() => loadHistory().attempts);
  // Freeze guidance through the whole session, including after an offline
  // resume. A first bronze never changes the controls between two turns.
  const [startingProgress] = useState(() => {
    const earlier = history.filter(
      (a) => a.practice?.curriculum?.session !== plan.id,
    );
    const ids = [...new Set(plan.tasks.map((t) => t.step))];
    return new Map(
      ids
        .filter((id) => plan.kind !== "daily" || isFirstMatch(stepById(id)!))
        .map((id) => [id, skillProgress(stepById(id)!, earlier, plan.range)]),
    );
  });
  const legacyHide = useMemo(
    () =>
      plan.version < 3 &&
      history.some(
        (a) =>
          a.practice?.curriculum?.session === plan.id &&
          a.visualFeedback === "after",
      ),
    [history, plan],
  );
  const [status, setStatus] = useState<
    "ready" | "loading" | "running" | "paused" | "done"
  >(() =>
    completedTasks(plan, history).size === plan.tasks.length ? "done" : "ready",
  );
  const [inputProblem, setInputProblem] = useState(false);
  const [error, setError] = useState(""),
    [position, setPosition] = useState<SessionPosition | null>(null),
    [frames, setFrames] = useState<PitchFrame[]>([]);
  const [activeTask, setActiveTask] = useState(plan.tasks[0]),
    [replaying, setReplaying] = useState<Replay | null>(null);
  const recordings = useRef(new Map<string, Blob>()),
    epoch = useRef(0),
    state = useRef(status);
  state.current = status;
  const sync = useAudioSync(),
    monitor = useMonitoring();
  const { done, remaining, supported, hasSupport, saved } = useMemo(() => {
    const done = completedTasks(plan, history);
    const remaining = plan.tasks.filter((t) => !done.has(t.id));
    const saved = new Map(
      history
        .filter(
          (a) =>
            a.practice?.curriculum?.session === plan.id &&
            done.has(a.practice.curriculum.task),
        )
        .map((a) => [a.practice!.curriculum!.task, a]),
    );
    return {
      done,
      remaining,
      supported: remaining.some((t) => stepById(t.step)!.aids.piano !== "none"),
      hasSupport: remaining.some(taskHasSupport),
      saved,
    };
  }, [plan, history]);
  const step = stepById(activeTask.step)!;
  const introStep = stepById(remaining[0]?.step || step.id)!;
  const hidePitch = legacyHide || step.aids.visual === "after";
  const active = status === "running" || status === "loading";
  const starter = isFirstMatch(step) && !startingProgress.get(step.id)?.passed;
  const metFirstGoal = useMemo(
    () =>
      !hidePitch &&
      starter &&
      Array.from(saved.values()).some(
        (a) =>
          a.practice?.curriculum?.step === step.id &&
          qualifyingAttempt(step, a),
      ),
    [step, saved, hidePitch, starter],
  );
  function pause(message = "") {
    window.scrollTo(0, 0);
    epoch.current++;
    engine.stop();
    setError(message);
    setStatus("paused");
    setReplaying(null);
  }
  useEffect(() => {
    const hidden = () => {
      if (!document.hidden) return;
      if (state.current === "running" || state.current === "loading") {
        pause("Session paused. The unfinished attempt will restart.");
      } else if (state.current === "done") {
        epoch.current++;
        engine.stop();
        setReplaying(null);
      }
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
    window.scrollTo(0, 0);
    setInputProblem(false);
    const stored = loadHistory();
    if (stored.warning) {
      setError(stored.warning);
      return;
    }
    const completed = completedTasks(plan, stored.attempts);
    const batch = plan.tasks.filter((t) => !completed.has(t.id));
    setHistory(stored.attempts);
    if (!batch.length) {
      setStatus("done");
      return;
    }
    const run = ++epoch.current;
    const cues = planCues(batch, supportSound);
    const frameLists = new Map<number, PitchFrame[]>();
    const usedSync = effectiveSync(sync),
      usedMonitor = monitor.enabled && monitor.headphones;
    setError("");
    setStatus("loading");
    setFrames([]);
    setPosition(null);
    setActiveTask(batch[0]);
    try {
      await engine.session(
        cues,
        {
          position: (p) => {
            if (run !== epoch.current) return;
            setPosition(p);
            setActiveTask(batch[p.index]);
            setFrames(frameLists.get(p.index) || []);
            setStatus("running");
          },
          frame: (i, f) => {
            if (run === epoch.current)
              frameLists.set(i, [...(frameLists.get(i) || []), f]);
          },
          result: (i, frames, blob) => {
            if (run !== epoch.current) return;
            const task = batch[i],
              s = stepById(task.step)!,
              ex = stepExercise(s);
            frameLists.delete(i);
            if (completed.has(task.id)) return;
            const taskHidden = legacyHide || s.aids.visual === "after",
              curriculumVersion = plan.curriculumVersion ?? 1;
            const measured = task.game
              ? scoreGame({ targets: task.targets, game: task.game }, frames)
              : {
                  metrics: scoreAttempt(ex, task.targets, frames),
                  game: undefined,
                };
            try {
              const next = saveAttempt({
                id: crypto.randomUUID(),
                date: new Date().toISOString(),
                exerciseId: ex.id,
                key: `${comparisonKey(ex, task.targets, usedMonitor, usedSync)}:skill${curriculumVersion}:${s.id}${taskHidden ? ":no-visual" : ""}${task.game ? ":game1" : ""}`,
                notes: sequenceName(task.targets),
                version: SCORING_VERSION,
                monitoring: usedMonitor,
                visualFeedback: taskHidden ? "after" : undefined,
                sync: usedSync.enabled ? usedSync : undefined,
                practice: {
                  mode: "varied",
                  range: plan.range,
                  generator: GENERATOR_VERSION,
                  curriculum: {
                    step: s.id,
                    tier: s.tier,
                    version: curriculumVersion,
                    ...(curriculumVersion >= 2
                      ? { protocol: lessonProtocol(s), aids: { ...s.aids } }
                      : {}),
                    session: plan.id,
                    task: task.id,
                    source: plan.kind,
                  },
                },
                evidence: makeEvidence(ex, task.targets, frames, {
                  challenge: task.game,
                  presentation: task.game
                    ? `${task.game.format}:${task.game.tier}:v${task.game.version}`
                    : taskHidden
                      ? "after"
                      : "full",
                  monitorLevel: usedMonitor ? monitor.level : 0,
                  reference: "session",
                  cue: cues[i],
                }),
                metrics: measured.metrics,
                ...(measured.game ? { game: measured.game } : {}),
              });
              completed.add(task.id);
              recordings.current.set(task.id, blob);
              setHistory(next);
              onSaved(next);
            } catch (e) {
              pause(audioError(e));
            }
          },
          done: () => {
            if (run !== epoch.current) return;
            setStatus("done");
            setPosition(null);
            window.scrollTo(0, 0);
          },
          fail: (message) => {
            if (run === epoch.current) pause(message);
          },
        },
        { sync: usedSync, monitorLevel: usedMonitor ? monitor.level : 0 },
      );
    } catch (e) {
      if (run !== epoch.current) return;
      setInputProblem(
        e instanceof DOMException &&
          ["NotAllowedError", "NotFoundError", "NotReadableError"].includes(
            e.name,
          ),
      );
      pause(audioError(e));
    }
  }
  const title =
    plan.kind === "daily"
      ? "Today’s practice"
      : lessonLabel(stepById(plan.tasks[0].step)!);
  const phase = position?.phase;
  const resting = phase === "rest" || phase === "finished";
  const first = plan.kind !== "daily" && starter;
  const inputDelay = effectiveSync(sync).inputMs;
  async function replay(request: Replay) {
    const current = ++epoch.current;
    engine.stop();
    setError("");
    if (replaying?.task === request.task && replaying.kind === request.kind) {
      setReplaying(null);
      return;
    }
    const task = plan.tasks.find((t) => t.id === request.task);
    if (!task) return;
    setReplaying(request);
    const done = () => {
      if (current === epoch.current) setReplaying(null);
    };
    const fail = (message: string) => {
      if (current !== epoch.current) return;
      setError(message);
      done();
    };
    try {
      if (request.kind === "reference") {
        const evidence = saved.get(request.task)?.evidence;
        await engine.reference(
          evidence?.schedule?.reference ?? task.game?.reference ?? task.targets,
          () => {},
          done,
          fail,
          evidence?.sound ?? "piano",
        );
      } else {
        const blob = recordings.current.get(request.task);
        if (!blob) return done();
        await engine.replay(blob, () => {}, done, fail);
      }
    } catch (e) {
      fail(audioError(e));
    }
  }
  if (warmingUp) {
    const returnToLesson = () => {
      setSupportSound(loadSupportSound());
      setWarmingUp(false);
      window.scrollTo(0, 0);
    };
    return (
      <FollowTone
        range={plan.range}
        lessonNotes={remaining.map((t) => t.targets[0].midi)}
        onExit={returnToLesson}
        onNext={returnToLesson}
      />
    );
  }
  return (
    <main
      className={`session-screen ${active ? "is-playing" : ""} ${step.format ? `game-session game-${step.format}` : ""}`}
      style={
        {
          "--skill-color": step.format
            ? GAME_INFO[step.format].color
            : skillColors[step.family],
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
        {active && metFirstGoal ? (
          <span className="goal-saved" role="status">
            <Check size={17} /> Goal reached
          </span>
        ) : (
          <span>
            {(active && plan.kind !== "daily") || (status === "ready" && !first)
              ? "Pitch Story"
              : title}
          </span>
        )}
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
      {error && !inputProblem && (
        <p className="notice" role="alert">
          {error}
        </p>
      )}
      {active ? (
        <>
          <GameTiming
            task={activeTask}
            position={position}
            frames={frames}
            inputDelayMs={inputDelay}
            hidden={hidePitch}
            starter={starter}
          />
          <div
            className={`session-stage phase-${phase}`}
            data-phase={phase || "loading"}
            data-task={activeTask.id}
          >
            {resting ? (
              <TurnResult
                result={saved.get(activeTask.id)}
                hidden={!!(legacyHide || step.aids.selfCheck)}
              />
            ) : activeTask.game ? (
              <GameStage
                task={activeTask}
                position={position}
                frames={frames}
                inputDelayMs={inputDelay}
                sound={supportSound}
              />
            ) : (
              <PitchLane
                tall={window.innerWidth < 761 && window.innerHeight > 650}
                rhythmOnly={hidePitch && phase !== "reference"}
                targets={activeTask.targets}
                frames={phase === "singing" ? frames : []}
                starter={starter}
                phase={phase ?? "ready"}
                time={position?.time ?? -2}
                inputDelayMs={inputDelay}
              />
            )}
          </div>
          <footer className="session-bottom">
            <span>
              {position
                ? `${Math.floor((position.total - position.elapsed) / 60)}:${String(Math.floor((position.total - position.elapsed) % 60)).padStart(2, "0")} left`
                : "Preparing audio"}
            </span>
            <button className="secondary" onClick={() => pause()}>
              <Pause size={18} /> Pause
            </button>
          </footer>
        </>
      ) : status === "done" ? (
        <SessionSummary
          plan={plan}
          history={history}
          recordings={recordings.current}
          replaying={replaying}
          onReplay={(r) => void replay(r)}
          onExit={onExit}
          onRepeat={onRepeat}
          onLesson={onLesson}
        />
      ) : (
        <section className="session-intro page-enter">
          <div className="intro-brief">
            <span className="skill-emblem">
              <SkillIcon
                exerciseId={introStep.exerciseId}
                family={introStep.family}
                size={56}
              />
            </span>
            <span className="eyebrow">
              {inputProblem
                ? "AUDIO SETUP"
                : status === "paused"
                  ? "PAUSED"
                  : `${remaining.length} ${remaining.length === 1 ? "TURN" : "TURNS"} · ABOUT ${Math.max(1, Math.round(planSeconds(remaining) / 60))} MIN`}
            </span>
            <h1>
              {inputProblem
                ? "Check your microphone"
                : status === "paused"
                  ? "Take a breath"
                  : first
                    ? "Match one note"
                    : plan.kind !== "daily" && introStep.aids.piano !== "none"
                      ? `${introStep.title} · level ${introStep.tier}`
                      : title}
            </h1>
            {inputProblem ? (
              <>
                <p role="alert">{error}</p>
                <a className="range-shortcut" href="#indstillinger/mic">
                  Open microphone test <ArrowRight size={16} />
                </a>
              </>
            ) : status === "paused" ? (
              <p>
                Completed turns are saved. The next one starts with the
                reference again.
              </p>
            ) : first ? (
              <>
                <ol className="sing-steps">
                  <li>
                    {introStep.aids.piano === "none"
                      ? "Listen to one note."
                      : "Listen to the note. It will play again as you sing."}
                  </li>
                  <li>
                    After the countdown, sing “ah” as the bar reaches the line.
                  </li>
                  <li>
                    Keep your dot in the band for 1 second to earn bronze. Small
                    breaks are fine.
                  </li>
                </ol>
                <a className="range-shortcut" href="#registertest/path">
                  Too high or low? Find your range <ArrowRight size={16} />
                </a>
              </>
            ) : plan.kind === "daily" ? (
              <p>
                Listen first, then sing after the countdown. Each turn starts
                automatically. Pause whenever you need a break.
              </p>
            ) : (
              <p>
                {introStep.format
                  ? introStep.description
                  : introStep.aids.selfCheck
                    ? "Listen, then sing on “ah”. Follow the rhythm without a pitch guide. Your results appear at the end."
                    : stepExercise(introStep).instruction}
              </p>
            )}
            {plan.kind !== "daily" && !first && status !== "paused" && (
              <LessonGoal
                step={introStep}
                progress={startingProgress.get(introStep.id)!}
                range={plan.range}
              />
            )}
          </div>
          <div className="intro-actions">
            {supported && (
              <p className="headphones-requirement">
                <Headphones size={16} /> Headphones required
              </p>
            )}
            {hasSupport && (
              <SupportSoundSelect
                value={supportSound}
                onChange={setSupportSound}
              />
            )}
            <details className="help-details session-options">
              <summary>
                <Volume2 size={17} /> Voice monitoring ·{" "}
                {monitor.enabled ? "On" : "Off"}
              </summary>
              <MonitoringControls compact />
              <p className="small">
                Bluetooth? Adjust <a href="#synk">audio sync in Settings</a>{" "}
                before the session. Wireless monitoring may still sound delayed.
              </p>
            </details>
            <button className="primary" onClick={() => void start()}>
              <Play size={19} fill="currentColor" />
              {inputProblem
                ? "Try again"
                : done.size || status === "paused"
                  ? "Resume session"
                  : "Start session"}
            </button>

            {plan.kind !== "daily" &&
            isFirstMatch(introStep) &&
            status === "ready" ? (
              <button
                className="text-button warmup-link"
                onClick={() => {
                  window.scrollTo(0, 0);
                  setWarmingUp(true);
                }}
              >
                <Headphones size={18} /> Warm up first · Headphones
              </button>
            ) : (
              <button className="text-button" onClick={onExit}>
                <ArrowLeft size={16} /> Back
              </button>
            )}
          </div>
        </section>
      )}
    </main>
  );
}
