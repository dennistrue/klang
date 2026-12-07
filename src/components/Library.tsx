import {
  AudioLines,
  Check,
  ChevronRight,
  Clock3,
  Headphones,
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
import type { PracticeMode } from "../core/practice";
const icons = [Target, Waves, Zap, Activity, MoveUpRight, Music2, Music4];
const groups = [
  {
    title: "Syng med klaveret",
    text: "Støtte under hele forsøget · brug hovedtelefoner",
    ids: ["guided-hold", "guided-small", "guided-three", "guided-melody"],
    color: "blue",
  },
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
export function Library({
  mode,
  onMode,
  history,
  range,
  onSelect,
}: {
  mode: PracticeMode;
  onMode: (mode: PracticeMode) => void;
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
          <span className="eyebrow">STEMMETRÆNING</span>
          <h1>Find tonen.</h1>
          <p>Et par minutter. Lidt mere sikkerhed i stemmen.</p>
        </div>
        <a className="range-chip desktop-range" href="#indstillinger">
          {noteName(range.low)}–{noteName(range.high)} <AudioLines size={16} />
        </a>
      </div>
      <section className="start-card">
        <div className="start-copy">
          <span className="start-label">
            {history.length ? "DIN NÆSTE RUNDE" : "START I DIT EGET TEMPO"}
          </span>
          <h2>
            {history.length ? "Klar til en tone mere?" : "En tone ad gangen."}
          </h2>
          <p>
            {history.length
              ? "Et lille forsøg kan gøre en stor forskel."
              : "Lyt til klaveret, og find samme tone med stemmen."}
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
        <svg className="start-motif" viewBox="0 0 124 88" aria-hidden="true">
          <path d="M0 24h124M0 44h124M0 64h124" className="motif-grid" />
          <rect
            x="12"
            y="34"
            width="100"
            height="20"
            rx="5"
            className="motif-note"
          />
          <path
            d="M4 71C18 72 18 61 29 60S40 42 51 44s13-3 23 0 15-2 23 0 12 0 23 0"
            className="motif-voice"
          />
        </svg>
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
      {history.length > 0 && (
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
      )}
      <div className="library-title">
        <h2>Vælg en øvelse</h2>
        <span>Dit tempo. Alle niveauer.</span>
      </div>
      <section className="practice-choice" aria-label="Træningsform">
        <div
          className="practice-switch"
          role="group"
          aria-label="Vælg træningsform"
        >
          <button
            aria-pressed={mode === "varied"}
            onClick={() => onMode("varied")}
          >
            Nye forløb
          </button>
          <button
            aria-pressed={mode === "fixed"}
            onClick={() => onMode("fixed")}
          >
            Faste forløb
          </button>
        </div>
        <p>
          {mode === "varied"
            ? "Nye toner og bevægelser i hver runde. Fem forløb, tilpasset dit register og øvelsens niveau."
            : "De samme fem forløb i blandet rækkefølge. Brug dem jævnligt til at følge din udvikling på ens opgaver."}
        </p>
        <span>
          Gælder øvelser med score. Prøv igen gentager altid samme forløb.
        </span>
      </section>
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
                  Icon = icons[index] || Headphones,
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
