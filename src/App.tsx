import { useEffect, useState } from "react";
import {
  ChartNoAxesCombined,
  SlidersHorizontal,
  Music2,
  Route,
  Sun,
} from "./components/Icons";
import { EXERCISES, noteName } from "./core/exercises";
import type { VoiceRange } from "./core/exercises";
import { loadHistory, loadRange } from "./core/storage";
import { Brand } from "./components/Brand";
import { Today } from "./components/Today";
import { Trail } from "./components/Trail";
import { SessionPlayer } from "./components/SessionPlayer";
import { dailyPlan, makeStepPlan } from "./core/plans";
import { SKILL_STEPS, stepById, stepUnlocked } from "./core/curriculum";
import { useMonitoring } from "./hooks/useMonitoring";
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
const readRoute = () => window.location.hash.slice(1) || "traening";
export function navigate(route: string, replace = false) {
  if (replace) {
    window.history.replaceState(null, "", `#${route}`);
    window.dispatchEvent(new HashChangeEvent("hashchange"));
  } else window.location.hash = route;
}
export default function App() {
  const [mode] = useState(loadPracticeMode);
  const monitoring = useMonitoring();
  const [dailyHeadphones, setDailyHeadphones] = useState(() => {
    try {
      return localStorage.getItem("klang.daily-headphones") === "true";
    } catch {
      return false;
    }
  });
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
  const today = () => dailyPlan(range, stored.attempts, dailyHeadphones);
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
            navigate(
              kind === "daily"
                ? "traening"
                : kind === "path"
                  ? "sti"
                  : "oevelser",
              true,
            )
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
        onExit={() => navigate("indstillinger", true)}
        onApply={(value) => {
          setRange(value);
          navigate("indstillinger", true);
        }}
      />
    );
  const page =
    section === "udvikling"
      ? "udvikling"
      : section === "indstillinger"
        ? "indstillinger"
        : section === "sti"
          ? "sti"
          : section === "traening" || section === "niveau"
            ? "traening"
            : "oevelser";
  return (
    <div className="app-shell">
      <aside className="app-rail">
        <Brand />
        <nav className="app-nav" aria-label="Main navigation">
          <a
            href="#traening"
            aria-current={page === "traening" ? "page" : undefined}
          >
            <Sun size={22} />
            <span>Today</span>
          </a>
          <a href="#sti" aria-current={page === "sti" ? "page" : undefined}>
            <Route size={22} />
            <span>Path</span>
          </a>
          <a
            href="#oevelser"
            aria-current={page === "oevelser" ? "page" : undefined}
          >
            <Music2 size={22} />
            <span>Exercises</span>
          </a>
          <a
            href="#udvikling"
            aria-current={page === "udvikling" ? "page" : undefined}
          >
            <ChartNoAxesCombined size={22} />
            <span>Progress</span>
          </a>
          <a
            className="nav-settings"
            href="#indstillinger"
            aria-current={page === "indstillinger" ? "page" : undefined}
          >
            <SlidersHorizontal size={22} />
            <span>Settings</span>
          </a>
        </nav>
      </aside>
      <main className="app-main">
        <header className="mobile-header">
          <Brand />
          <a
            href="#indstillinger"
            className="range-chip"
            aria-label={`Your range: ${noteName(range.low)} til ${noteName(range.high)}`}
          >
            <SlidersHorizontal size={15} />
            {noteName(range.low)}–{noteName(range.high)}
          </a>
        </header>
        {stored.warning && (
          <div className="notice" role="alert">
            {stored.warning}
          </div>
        )}
        {page === "traening" && (
          <Today
            plan={today()}
            history={stored.attempts}
            headphones={dailyHeadphones}
            onHeadphones={(v) => {
              setDailyHeadphones(v);
              try {
                localStorage.setItem("klang.daily-headphones", String(v));
              } catch {}
              monitoring.setHeadphones(v);
            }}
            onStart={() => navigate("pas/daily")}
          />
        )}
        {page === "sti" && (
          <Trail
            history={stored.attempts}
            range={range}
            headphones={dailyHeadphones || monitoring.headphones}
            onStart={(s) => navigate(`pas/path/${s.id}`)}
          />
        )}
        {page === "oevelser" && (
          <Library
            range={range}
            onSelect={(id) =>
              navigate(id === "follow" ? "oevelse/follow" : `pas/free/${id}`)
            }
          />
        )}
        {page === "udvikling" && (
          <History
            key={id || lastExercise}
            history={stored.attempts}
            initialExercise={
              id && EXERCISES.some((e) => e.id === id) ? id : lastExercise
            }
          />
        )}
        {page === "indstillinger" && (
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
