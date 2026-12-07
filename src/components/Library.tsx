import { ChevronRight } from "lucide-react";
import { EXERCISES, noteName } from "../core/exercises";
import type { VoiceRange } from "../core/exercises";
import type { PracticeMode } from "../core/practice";
const groups = [
  {
    title: "Med klaver",
    ids: [
      "follow",
      "guided-hold",
      "guided-small",
      "guided-three",
      "guided-melody",
    ],
  },
  { title: "Enkelttoner", ids: ["match", "hold", "attack"] },
  {
    title: "Intervaller & melodier",
    ids: ["small", "large", "three", "melody"],
  },
];
export function Library({
  mode,
  onMode,
  range,
  onSelect,
}: {
  mode: PracticeMode;
  onMode: (mode: PracticeMode) => void;
  range: VoiceRange;
  onSelect: (id: string) => void;
}) {
  return (
    <div className="library-page page-enter">
      <div className="page-heading">
        <h1>Find tonen.</h1>
        <a className="range-chip desktop-range" href="#indstillinger">
          {noteName(range.low)}–{noteName(range.high)}
        </a>
      </div>
      <div className="library-toolbar">
        <span>Vælg en øvelse</span>
        <label className="mode-select">
          <span className="sr-only">Træningsform</span>
          <select
            value={mode}
            onChange={(e) => onMode(e.target.value as PracticeMode)}
          >
            <option value="varied">Nye forløb</option>
            <option value="fixed">Faste forløb</option>
          </select>
        </label>
      </div>
      <details className="library-help help-details">
        <summary>Om forløbene</summary>
        <div>
          <p>
            En runde har fem forløb i dit register. Nye forløb varierer tonerne
            fra gang til gang. Faste forløb gentager de samme opgaver til
            sammenligning over tid.
          </p>
          <p>
            Prøv igen beholder altid de samme toner. Syng med tonen er fri
            træning uden score.
          </p>
        </div>
      </details>
      <div className="exercise-groups">
        {groups.map((group) => (
          <section className="exercise-group" key={group.title}>
            <h2>{group.title}</h2>
            <div className="exercise-list">
              {group.ids.map((id) => {
                const exercise = EXERCISES.find((e) => e.id === id);
                const title = exercise?.title || "Syng med tonen";
                return (
                  <button
                    className="exercise-option"
                    key={id}
                    onClick={() => onSelect(id)}
                    aria-label={`Vælg ${title}`}
                  >
                    <span className="exercise-copy">
                      <strong>{title}</strong>
                      <span>
                        {exercise?.description || "Fri træning · uden score"}
                      </span>
                    </span>
                    <ChevronRight
                      size={18}
                      className="option-chevron"
                      aria-hidden="true"
                    />
                  </button>
                );
              })}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
