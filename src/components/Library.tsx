import {
  AudioLines,
  Check,
  ChevronRight,
  Clock3,
  Headphones,
  Sparkles,
  Target,
  Waves,
  Zap,
  MoveUpRight,
  Music2,
  Music4,
  Activity,
} from "lucide-react";
import { EXERCISES, makeTargets, noteName } from "../core/exercises";
import type { VoiceRange } from "../core/exercises";
import { comparisonKey } from "../core/scoring";
import type { Attempt } from "../core/storage";
const icons = [Target, Waves, Zap, Activity, MoveUpRight, Music2, Music4];
const groups = [
  {
    title: "Find din tone",
    text: "Et godt sted at begynde",
    ids: ["match", "hold", "attack"],
    color: "green",
  },
  {
    title: "Tag det næste spring",
    text: "Fra én tone til flere",
    ids: ["small", "large"],
    color: "purple",
  },
  {
    title: "Få melodien med",
    text: "Sæt tonerne sammen",
    ids: ["three", "melody"],
    color: "peach",
  },
];
export function SoundBuddy({ mood = "happy" }: { mood?: "happy" | "listen" }) {
  return (
    <svg
      className={`sound-buddy ${mood}`}
      viewBox="0 0 180 170"
      fill="none"
      aria-hidden="true"
    >
      <ellipse cx="90" cy="150" rx="48" ry="8" fill="#526b4620" />
      <path
        d="M45 75C45 47 62 26 90 26s45 21 45 49v30c0 25-18 40-45 40s-45-15-45-40V75Z"
        fill="#caf18c"
      />
      <path
        d="M45 104c0 25 18 40 45 40s45-15 45-40"
        stroke="#9eca65"
        strokeWidth="6"
      />
      <path
        d="M62 65v15m56-15v15"
        stroke="#304e3c"
        strokeWidth="6"
        strokeLinecap="round"
      />
      {mood === "happy" ? (
        <path
          d="M78 93q12 16 24 0"
          stroke="#304e3c"
          strokeWidth="5"
          strokeLinecap="round"
        />
      ) : (
        <ellipse cx="90" cy="97" rx="7" ry="10" fill="#304e3c" />
      )}
      <path
        d="M33 87V71c0-34 25-56 57-56s57 22 57 56v16"
        stroke="#44564f"
        strokeWidth="8"
        strokeLinecap="round"
      />
      <rect x="24" y="72" width="19" height="34" rx="9.5" fill="#44564f" />
      <rect x="137" y="72" width="19" height="34" rx="9.5" fill="#44564f" />
      <path
        d="m155 24 5-9m-141 28-8-4m150 86 9 2"
        stroke="#9d8bd4"
        strokeWidth="4"
        strokeLinecap="round"
      />
    </svg>
  );
}
export function Library({
  history,
  range,
  onSelect,
}: {
  history: Attempt[];
  range: VoiceRange;
  onSelect: (id: string) => void;
}) {
  const resume =
    EXERCISES.find((e) => e.id === history.at(-1)?.exerciseId) || EXERCISES[0];
  const days = new Set(
    history.map((a) => new Date(a.date).toLocaleDateString("da-DK")),
  ).size;
  const today = history.filter(
    (a) =>
      new Date(a.date).toLocaleDateString("da-DK") ===
      new Date().toLocaleDateString("da-DK"),
  ).length;
  return (
    <div className="library-page page-enter">
      <div className="page-heading">
        <div>
          <span className="eyebrow">LIDT ØVELSE. MERE TONESIKKERHED.</span>
          <h1>
            Hvad skal vi
            <br className="mobile-break" /> synge i dag?
          </h1>
        </div>
        <a className="range-chip desktop-range" href="#indstillinger">
          {noteName(range.low)}–{noteName(range.high)} <AudioLines size={16} />
        </a>
      </div>
      <section className="start-card">
        <div className="start-copy">
          <span className="pill">
            <Sparkles size={13} />
            {history.length ? "FORTSÆT I DIT TEMPO" : "EN GOD BEGYNDELSE"}
          </span>
          <h2>
            {history.length ? "Klar til en tone mere?" : "Din næste gode vane."}
          </h2>
          <p>
            {history.length
              ? "Et lille forsøg kan gøre en stor forskel."
              : "Lyt, syng, og lær din stemme bedre at kende."}
          </p>
          <button className="primary" onClick={() => onSelect(resume.id)}>
            {history.length ? "Fortsæt træningen" : "Lad os synge"}{" "}
            <Headphones size={18} />
          </button>
          <span className="start-caption">
            {resume.title} · I dit stemmeregister
          </span>
        </div>
        <SoundBuddy />
      </section>
      <div className="practice-stats" aria-label="Din træning">
        <div>
          <span className="stat-icon">
            <Check size={17} />
          </span>
          <strong>{today}</strong>
          <span>forsøg i dag</span>
        </div>
        <div>
          <span className="stat-icon purple">
            <Clock3 size={17} />
          </span>
          <strong>{days}</strong>
          <span>træningsdage</span>
        </div>
      </div>
      <div className="library-title">
        <h2>Vælg en øvelse</h2>
        <span>Alle er åbne</span>
      </div>
      <div className="exercise-groups">
        {groups.map((group, groupIndex) => (
          <section
            className={`exercise-group ${group.color}`}
            key={group.title}
          >
            <div className="group-heading">
              <span className="group-number">{groupIndex + 1}</span>
              <div>
                <h3>{group.title}</h3>
                <p>{group.text}</p>
              </div>
            </div>
            <div className="exercise-list">
              {EXERCISES.filter((e) => group.ids.includes(e.id)).map((e) => {
                const index = EXERCISES.indexOf(e),
                  Icon = icons[index],
                  attempts = history.filter(
                    (a) => a.key === comparisonKey(e, makeTargets(e, range)),
                  );
                return (
                  <button
                    className="exercise-option"
                    key={e.id}
                    onClick={() => onSelect(e.id)}
                    aria-label={`Vælg ${e.title}`}
                  >
                    <span className="exercise-icon">
                      <Icon size={25} strokeWidth={1.8} />
                    </span>
                    <span className="exercise-copy">
                      <strong>{e.title}</strong>
                      <span>{e.description}</span>
                      <small>
                        {e.offsets.length}{" "}
                        {e.offsets.length === 1 ? "tone" : "toner"} ·{" "}
                        {(e.offsets.length * e.seconds).toLocaleString("da-DK")}{" "}
                        sek.
                        {attempts.length > 0 && (
                          <b>
                            {" "}
                            · Bedst:{" "}
                            {Math.max(...attempts.map((a) => a.metrics.score))}
                          </b>
                        )}
                      </small>
                    </span>
                    <ChevronRight size={19} className="option-chevron" />
                  </button>
                );
              })}
            </div>
          </section>
        ))}
      </div>
      <p className="library-footnote">
        <AudioLines size={18} /> Ingen hast. Gentag, så ofte du vil.
      </p>
    </div>
  );
}
