import { RangeSuggestion } from "./components/RangeSuggestion";
import { useEffect, useState } from "react";
import { SlidersHorizontal, ArrowLeft } from "./components/Icons";
import { EXERCISES, noteName, exerciseFitsRange } from "./core/exercises";
import type { VoiceRange } from "./core/exercises";
import { loadHistory, loadRange } from "./core/storage";
import { Brand } from "./components/Brand";
import { useMonitoring } from "./hooks/useMonitoring";
import { PracticeLauncher, DailyPracticeCard } from "./components/Today";
import { Trail } from "./components/Trail";
import { SessionPlayer } from "./components/SessionPlayer";
import {
  dailyPlan,
  makeStepPlan,
  completedTasks,
  loadPracticePreferences,
  savePracticePreferences,
} from "./core/plans";
import {
  SKILL_STEPS,
  stepById,
  historicalStepById,
  stepUnlocked,
  stepFitsRange,
} from "./core/curriculum";
import type { SessionPlan } from "./core/plans";
import { LevelSession } from "./components/LevelSession";
import { LEVELS, levelUnlocked } from "./core/levels";
import { Library } from "./components/Library";
import { PracticeRound } from "./components/PracticeRound";
import { RangeTest } from "./components/RangeTest";
import { FollowTone } from "./components/FollowTone";
import { Settings } from "./components/Settings";
import { History } from "./components/History";
import { AudioCalibration } from "./components/AudioCalibration";
import { invalidateSync } from "./core/sync";
import { loadPracticeMode } from "./core/practice";
import "./styles.css";
import "./journey.css";
import "./story.css";
const readRoute = () => window.location.hash.slice(1) || "sti";
export function navigate(route: string, replace = false) {
  if (replace) {
    window.history.replaceState(null, "", `#${route}`);
    window.dispatchEvent(new HashChangeEvent("hashchange"));
  } else window.location.hash = route;
}
export default function App() {
  const [mode] = useState(loadPracticeMode);
  const monitoring = useMonitoring();
  const [preferences, setPreferences] = useState(loadPracticePreferences);
  const updatePreferences = (
    next: ReturnType<typeof loadPracticePreferences>,
  ) => {
    setPreferences(next);
    savePracticePreferences(next);
  };
  const [route, setRoute] = useState(readRoute);
  const [range, setRange] = useState<VoiceRange>(loadRange);
  const [stored, setStored] = useState(loadHistory);
  const [lastExercise, setLastExercise] = useState("match");
  useEffect(() => {
    navigator.mediaDevices?.addEventListener("devicechange", invalidateSync);
    return () =>
      navigator.mediaDevices?.removeEventListener(
        "devicechange",
        invalidateSync,
      );
  }, []);
  useEffect(() => {
    const change = () => {
      setRoute(readRoute());
      window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", change);
    return () => window.removeEventListener("hashchange", change);
  }, []);
  const [section, id] = route.split("/");
  useEffect(() => {
    const stage = ["pas", "oevelse", "niveau", "registertest", "synk"].includes(
      section,
    );
    document.documentElement.dataset.surface = stage ? "stage" : "paper";
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute("content", stage ? "#211c2b" : "#fff8ee");
    document
      .querySelector('meta[name="apple-mobile-web-app-status-bar-style"]')
      ?.setAttribute("content", stage ? "black-translucent" : "default");
  }, [section]);
  const exercise =
    section === "oevelse" ? EXERCISES.find((e) => e.id === id) : undefined;
  useEffect(() => {
    if (exercise) setLastExercise(exercise.id);
  }, [exercise]);
  const levelIndex =
    section === "niveau" ? LEVELS.findIndex((l) => l.id === id) : -1;
  const refreshHistory = () => setStored(loadHistory());
  useEffect(() => {
    if (section !== "sti" || !id) return;
    const handle = requestAnimationFrame(() =>
      document
        .getElementById(`trin-${id}`)
        ?.scrollIntoView({ block: "center" }),
    );
    return () => cancelAnimationFrame(handle);
  }, [section, id]);
  const today = (fresh = false) =>
    dailyPlan(
      range,
      stored.attempts,
      !preferences.noHeadphones,
      preferences.minutes,
      fresh,
    );
  const unavailable =
    (exercise && !exerciseFitsRange(exercise, range)) ||
    (section === "niveau" &&
      levelIndex >= 0 &&
      LEVELS[levelIndex].exercises.some(
        (id) =>
          !exerciseFitsRange(
            EXERCISES.find((e) => e.id === id)!,
            range,
          ),
      )) ||
    (section === "pas" &&
      id !== "daily" &&
      (() => {
        const key = route.split("/")[2];
        const s =
          id === "path"
            ? stepById(key)
            : SKILL_STEPS.find((s) => s.exerciseId === key);
        return s && !stepFitsRange(s, range);
      })());
  if (unavailable)
    return (
      <main className="session-intro">
        <h1>This lesson needs more room</h1>
        <p>
          Your training range stays comfortable. Choose one of the steps that
          fits it.
        </p>
        <a href="#sti">Back to the path</a>
      </main>
    );
  if (section === "pas") {
    const kind = id,
      stepId = route.split("/")[2];
    const step =
      kind === "path"
        ? stepById(stepId)
        : SKILL_STEPS.find((s) => s.exerciseId === stepId);
    if (
      kind === "daily" ||
      (step && (kind === "free" || stepUnlocked(step, stored.attempts, range)))
    )
      return (
        <PlannedSession
          key={`${route}-${range.low}-${range.high}`}
          create={() =>
            kind === "daily"
              ? today()
              : makeStepPlan(
                  step!,
                  range,
                  stored.attempts,
                  kind === "free" ? "free" : "path",
                )
          }
          onSaved={refreshHistory}
          onExit={() =>
            navigate(kind === "path" ? `sti/${stepId}` : "sti", true)
          }
        />
      );
  }
  if (levelIndex >= 0 && levelUnlocked(levelIndex, stored.attempts, range))
    return (
      <LevelSession
        key={`${id}-${range.low}-${range.high}`}
        level={LEVELS[levelIndex]}
        range={range}
        history={stored.attempts}
        onSaved={refreshHistory}
        onExit={() => navigate("traening", true)}
        onNext={(id) => navigate(`niveau/${id}`, true)}
        onHistory={(id) => navigate(`udvikling/${id}`, true)}
      />
    );
  if (section === "synk")
    return <AudioCalibration onExit={() => navigate("indstillinger", true)} />;
  if (section === "oevelse" && id === "follow")
    return (
      <FollowTone
        range={range}
        onExit={() => navigate("oevelser", true)}
        onNext={() => navigate("oevelse/match", true)}
      />
    );
  if (exercise)
    return (
      <PracticeRound
        key={`${exercise.id}-${mode}`}
        mode={mode}
        exercise={exercise}
        range={range}
        history={stored.attempts}
        onSaved={refreshHistory}
        onExit={() => navigate("oevelser", true)}
        onNext={(id) => navigate(`oevelse/${id}`, true)}
        onHistory={() => navigate(`udvikling/${exercise.id}`, true)}
      />
    );
  if (section === "registertest")
    return (
      <RangeTest
        key={route}
        extension={id === "low" || id === "high" ? id : undefined}
        onExit={() => navigate("indstillinger", true)}
        onApply={(value) => {
          setRange(value);
          navigate("indstillinger", true);
        }}
      />
    );
  const node = section === "history" ? historicalStepById(id) : undefined;
  const isSettings = section === "indstillinger";
  const legacyLibrary = section === "oevelser";
  const showHistory = section === "udvikling" || !!node;
  const isPractice = section === "practice";
  const home = !isSettings && !legacyLibrary && !showHistory && !isPractice;
  const plan = home || isPractice ? today() : null;
  return (
    <div className="app-shell unified-shell">
      <main className="app-main">
        <header className="mobile-header">
          <Brand />
          <a
            href="#indstillinger"
            className="range-chip"
            aria-label={`Settings · Your range: ${noteName(range.low)} to ${noteName(range.high)}`}
          >
            <SlidersHorizontal size={15} />
            {noteName(range.low)}–{noteName(range.high)}
          </a>
        </header>
        {!home && (
          <a className="back-to-path" href={node ? `#sti/${node.id}` : "#sti"}>
            <ArrowLeft size={17} />
            Back to the path
          </a>
        )}
        {stored.warning && (
          <div className="notice" role="alert">
            {stored.warning}
          </div>
        )}
        {home && (
          <>
            <div className="path-home-heading">
              <span className="eyebrow">YOUR STORY STARTS WITH A NOTE.</span>
              <h1>Your pitch story.</h1>
            </div>
            <DailyPracticeCard
              plan={plan!}
              history={stored.attempts}
              onOpen={() => navigate("practice")}
            />
            <RangeSuggestion
              key={`${range.low}-${range.high}-${route}`}
              history={stored.attempts}
            />
            <Trail
              history={stored.attempts}
              range={range}
              onStart={(s) => navigate(`pas/path/${s.id}`)}
              onHistory={(s) => navigate(`history/${s.id}`)}
            />
          </>
        )}
        {isPractice && (
          <section className="practice-setup page-enter">
            <div className="path-home-heading">
              <span className="eyebrow">DAILY PRACTICE</span>
              <h1>Make a little time.</h1>
            </div>
            <PracticeLauncher
              plan={plan!}
              history={stored.attempts}
              minutes={preferences.minutes}
              noHeadphones={preferences.noHeadphones}
              onMinutes={(minutes) =>
                updatePreferences({ ...preferences, minutes })
              }
              onNoHeadphones={(noHeadphones) => {
                updatePreferences({ ...preferences, noHeadphones });
                if (noHeadphones) monitoring.setHeadphones(false);
              }}
              onStart={() => {
                if (
                  completedTasks(plan!, stored.attempts).size ===
                  plan!.tasks.length
                )
                  today(true);
                navigate("pas/daily");
              }}
            />
          </section>
        )}
        {legacyLibrary && (
          <Library
            range={range}
            onSelect={(id) =>
              navigate(id === "follow" ? "oevelse/follow" : `pas/free/${id}`)
            }
          />
        )}
        {showHistory && (
          <History
            key={node?.id || id || lastExercise}
            history={
              node
                ? stored.attempts.filter(
                    (a) => a.practice?.curriculum?.step === node.id,
                  )
                : stored.attempts
            }
            initialExercise={
              node?.exerciseId ||
              (id && EXERCISES.some((e) => e.id === id) ? id : lastExercise)
            }
            lesson={node}
          />
        )}
        {isSettings && (
          <Settings range={range} onRange={setRange} onClear={refreshHistory} />
        )}
      </main>
    </div>
  );
}

function PlannedSession({
  create,
  onSaved,
  onExit,
}: {
  create: () => SessionPlan;
  onSaved: () => void;
  onExit: () => void;
}) {
  const [plan] = useState(create);
  return <SessionPlayer plan={plan} onSaved={onSaved} onExit={onExit} />;
}
