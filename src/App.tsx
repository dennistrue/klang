import { setSurface } from "./core/surface";
import { RangeSuggestion } from "./components/RangeSuggestion";
import { lazy, Suspense, useEffect, useState } from "react";
import {
  SlidersHorizontal,
  ArrowLeft,
  Songbook,
  PyramidSteps,
} from "./components/Icons";
import { EXERCISES, noteName, exerciseFitsRange } from "./core/exercises";
import type { VoiceRange } from "./core/exercises";
import { type Attempt, loadHistory, loadRange } from "./core/storage";
import { Brand } from "./components/Brand";
import { useMonitoring } from "./hooks/useMonitoring";
import { PracticeLauncher, DailyPracticeCard } from "./components/Today";
import { NextLesson, Trail } from "./components/Trail";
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
  pathProgress,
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
const Songs = lazy(() => import("./songs/Songs"));
const Pyramids = lazy(() => import("./pyramids/Pyramids"));
const readRoute = () => {
  const hash = window.location.hash.slice(1) || "sti";
  // A link via the path also offers Update app in older installations.
  return hash.startsWith("sti/songs/add/") ? hash.slice(4) : hash;
};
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
  const [section, id, stepId] = route.split("/");
  useEffect(() => {
    const stage = ["pas", "oevelse", "niveau", "registertest", "synk"].includes(
      section,
    );
    setSurface(stage ? "#211c2b" : undefined);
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
    if (section === "indstillinger" && id === "mic") {
      const handle = requestAnimationFrame(() =>
        document
          .querySelector(".microphone-card")
          ?.scrollIntoView({ block: "start" }),
      );
      return () => cancelAnimationFrame(handle);
    }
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
  const step =
    section !== "pas"
      ? undefined
      : id === "path"
        ? stepById(stepId)
        : id === "free"
          ? SKILL_STEPS.find((s) => s.exerciseId === stepId)
          : undefined;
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
    (step && !stepFitsRange(step, range));
  // An old bookmark must land on the normal light path, where service
  // worker updates are safe. History links for archived steps still work.
  const unavailableLink =
    !unavailable &&
    ((section === "pas" &&
      id !== "daily" &&
      (!step ||
        (id === "path" && !stepUnlocked(step, stored.attempts, range)))) ||
      (section === "oevelse" && id !== "follow" && !exercise) ||
      (section === "niveau" &&
        (levelIndex < 0 ||
          !levelUnlocked(levelIndex, stored.attempts, range))));
  useEffect(() => {
    if (unavailableLink) navigate("sti", true);
  }, [unavailableLink, route]);
  if (unavailableLink) return null;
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
  if (section === "pyramids")
    return (
      <Suspense
        fallback={
          <main className="app-main" role="status">
            Opening pyramids…
          </main>
        }
      >
        <Pyramids key={`${range.low}-${range.high}`} range={range} page={id} />
      </Suspense>
    );
  if (section === "songs")
    return (
      <Suspense
        fallback={
          <main className="app-main" role="status">
            Opening songs…
          </main>
        }
      >
        <Songs route={route} range={range} />
      </Suspense>
    );
  if (section === "pas") {
    const kind = id;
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
        onSaved={(attempts) => setStored({ attempts, warning: "" })}
        onExit={() => navigate(kind === "path" ? `sti/${stepId}` : "sti", true)}
      />
    );
  }
  if (levelIndex >= 0)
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
        onExit={() => navigate(id === "path" ? "sti" : "indstillinger", true)}
        onApply={(value) => {
          setRange(value);
          navigate(id === "path" ? "sti" : "indstillinger", true);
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
  const path = home ? pathProgress(stored.attempts, range) : null;
  return (
    <div className="app-shell unified-shell">
      <main className="app-main">
        <header className="mobile-header">
          <Brand />
          {home && (
            <a href="#songs" className="home-songs">
              <Songbook size={20} />
              Songs
            </a>
          )}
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
          <a
            className="back-to-path"
            href={node && stepById(node.id) ? `#sti/${node.id}` : "#sti"}
          >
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
            <NextLesson
              path={path!}
              onStart={(s) => navigate(`pas/path/${s.id}`)}
              onDaily={() => navigate("practice")}
            />
            <div className="practice-shortcuts">
              <DailyPracticeCard
                plan={plan!}
                history={stored.attempts}
                onOpen={() => navigate("practice")}
              />
              <a
                className="pyramids-link"
                href="#pyramids"
                aria-label="Pyramids"
              >
                <PyramidSteps size={25} />
                <span>
                  <strong>Pyramids</strong>
                  <small>Sing up &amp; down</small>
                </span>
              </a>
            </div>
            <RangeSuggestion
              key={`${range.low}-${range.high}-${route}`}
              history={stored.attempts}
            />
            <Trail
              path={path!}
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
  onSaved: (attempts: Attempt[]) => void;
  onExit: () => void;
}) {
  const [plan, setPlan] = useState(create);
  return (
    <SessionPlayer
      key={plan.id}
      plan={plan}
      onSaved={onSaved}
      onExit={onExit}
      onRepeat={() => {
        window.scrollTo(0, 0);
        setPlan(create());
      }}
      onLesson={(id) => navigate(`pas/path/${id}`, true)}
    />
  );
}
