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
  Play,
} from "lucide-react";
import { EXERCISES, noteName } from "../core/exercises";
import type { VoiceRange } from "../core/exercises";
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
      <ellipse cx="90" cy="150" rx="48" ry="8" fill="#05102350" />
      <path
        d="M45 75C45 47 62 26 90 26s45 21 45 49v30c0 25-18 40-45 40s-45-15-45-40V75Z"
        fill="#70b5ff"
      />
      <path
        d="M45 104c0 25 18 40 45 40s45-15 45-40"
        stroke="#3e7ec9"
        strokeWidth="6"
      />
      <path
        d="M62 65v15m56-15v15"
        stroke="#102744"
        strokeWidth="6"
        strokeLinecap="round"
      />
      {mood === "happy" ? (
        <path
          d="M78 93q12 16 24 0"
          stroke="#102744"
          strokeWidth="5"
          strokeLinecap="round"
        />
      ) : (
        <ellipse cx="90" cy="97" rx="7" ry="10" fill="#102744" />
      )}
      <path
        d="M33 87V71c0-34 25-56 57-56s57 22 57 56v16"
        stroke="#a9d0ff"
        strokeWidth="8"
        strokeLinecap="round"
      />
      <rect x="24" y="72" width="19" height="34" rx="9.5" fill="#a9d0ff" />
      <rect x="137" y="72" width="19" height="34" rx="9.5" fill="#a9d0ff" />
      <path
        d="m155 24 5-9m-141 28-8-4m150 86 9 2"
        stroke="#87eadb"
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
          <button
            className="primary"
            onClick={() => onSelect(history.length ? resume.id : "follow")}
          >
            {history.length ? "Fortsæt træningen" : "Lad os synge"}{" "}
            <Headphones size={18} />
          </button>
          <span className="start-caption">
            {history.length
              ? `${resume.title} · 5 forløb i dit register`
              : "Syng med tonen · Begynd i dit eget tempo"}
          </span>
        </div>
        <SoundBuddy />
      </section>
      <a className="demo-entry" href="#demo">
        <span>
          <Play size={19} />
          <strong>Se Klang i aktion</strong>
        </span>
        <span>
          1 minut · ingen mikrofon <ChevronRight size={17} />
        </span>
      </a>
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
        <section className="exercise-group intro-group">
          <div className="group-heading">
            <span className="group-number">0</span>
            <div>
              <h3>Syng med</h3>
              <p>En rolig start med støtte fra klaveret</p>
            </div>
          </div>
          <button
            className="exercise-option"
            onClick={() => onSelect("follow")}
            aria-label="Vælg Syng med tonen"
          >
            <span className="exercise-icon">
              <Headphones size={25} />
            </span>
            <span className="exercise-copy">
              <strong>Syng med tonen</strong>
              <span>Hør tonen hele tiden, mens du finder den.</span>
              <small>5 toner · Frit tempo · Uden score</small>
            </span>
            <ChevronRight size={19} className="option-chevron" />
          </button>
        </section>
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
                  attempts = history.filter((a) => a.exerciseId === e.id);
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
                        5 forløb · {e.offsets.length}{" "}
                        {e.offsets.length === 1 ? "tone" : "toner"} pr. forløb
                        {attempts.length > 0 && (
                          <b> · {attempts.length} forsøg</b>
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
