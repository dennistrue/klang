import { useEffect, useState } from "react";
import {
  AudioLines,
  ChartNoAxesCombined,
  SlidersHorizontal,
  Music2,
  Route,
} from "lucide-react";
import { EXERCISES, noteName } from "./core/exercises";
import type { VoiceRange } from "./core/exercises";
import { loadHistory, loadRange } from "./core/storage";
import { LearningPath } from "./components/LearningPath";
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
import { loadPracticeMode, savePracticeMode } from "./core/practice";
import "./styles.css";
const readRoute = () => window.location.hash.slice(1) || "traening";
export function navigate(route: string, replace = false) {
  if (replace) {
    window.history.replaceState(null, "", `#${route}`);
    window.dispatchEvent(new HashChangeEvent("hashchange"));
  } else window.location.hash = route;
}
export default function App() {
  const [mode, setMode] = useState(loadPracticeMode);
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
  const exercise =
    section === "oevelse" ? EXERCISES.find((e) => e.id === id) : undefined;
  useEffect(() => {
    if (exercise) setLastExercise(exercise.id);
  }, [exercise]);
  const levelIndex =
    section === "niveau" ? LEVELS.findIndex((l) => l.id === id) : -1;
  const refreshHistory = () => setStored(loadHistory());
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
        : section === "traening" || section === "niveau"
          ? "traening"
          : "oevelser";
  return (
    <div className="app-shell">
      <aside className="app-rail">
        <a className="brand" href="#traening" aria-label="Klang – forløb">
          <AudioLines size={30} />
          <span>
            klang<span>.</span>
          </span>
        </a>
        <nav className="app-nav" aria-label="Hovednavigation">
          <a
            href="#traening"
            aria-current={page === "traening" ? "page" : undefined}
          >
            <Route size={22} />
            <span>Forløb</span>
          </a>
          <a
            href="#oevelser"
            aria-current={page === "oevelser" ? "page" : undefined}
          >
            <Music2 size={22} />
            <span>Øvelser</span>
          </a>
          <a
            href="#udvikling"
            aria-current={page === "udvikling" ? "page" : undefined}
          >
            <ChartNoAxesCombined size={22} />
            <span>Udvikling</span>
          </a>
          <a
            href="#indstillinger"
            aria-current={page === "indstillinger" ? "page" : undefined}
          >
            <SlidersHorizontal size={22} />
            <span>Indstillinger</span>
          </a>
        </nav>
      </aside>
      <main className="app-main">
        <header className="mobile-header">
          <a className="brand" href="#traening" aria-label="Klang – forløb">
            <AudioLines size={25} />
            <span>
              klang<span>.</span>
            </span>
          </a>
          <a
            href="#indstillinger"
            className="range-chip"
            aria-label={`Dit register: ${noteName(range.low)} til ${noteName(range.high)}`}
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
          <LearningPath
            history={stored.attempts}
            range={range}
            requestedLevel={section === "niveau" ? id : undefined}
          />
        )}
        {page === "oevelser" && (
          <Library
            mode={mode}
            onMode={(value) => {
              setMode(value);
              savePracticeMode(value);
            }}
            range={range}
            onSelect={(id) => navigate(`oevelse/${id}`)}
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
