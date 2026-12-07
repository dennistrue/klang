import { ChevronRight } from "./Icons";
import { EXERCISES, noteName } from "../core/exercises";
import type { VoiceRange } from "../core/exercises";
import { SKILL_STEPS } from "../core/curriculum";
import { SkillIcon, skillColors } from "./SkillIcon";
const groups = [
  {
    title: "Med klaver",
    ids: ["guided-hold", "guided-small", "guided-three", "guided-melody"],
  },
  { title: "Enkelttoner", ids: ["match", "hold", "attack"] },
  {
    title: "Intervaller & melodier",
    ids: ["small", "large", "three", "melody"],
  },
  { title: "Fri opvarmning", ids: ["follow"] },
];
export function Library({
  range,
  onSelect,
}: {
  range: VoiceRange;
  onSelect: (id: string) => void;
}) {
  return (
    <div className="library-page page-enter">
      <div className="page-heading">
        <h1>Træn frit.</h1>
        <a className="range-chip desktop-range" href="#indstillinger">
          {noteName(range.low)}–{noteName(range.high)}
        </a>
      </div>
      <div className="library-toolbar">
        <span>Vælg en øvelse</span>
      </div>
      <p className="library-description">
        Vælg frit. Fem varierede forløb i ét sammenhængende pas.
      </p>
      <div className="exercise-groups">
        {groups.map((group) => (
          <section className="exercise-group" key={group.title}>
            <h2>{group.title}</h2>
            <div className="exercise-list">
              {group.ids.map((id) => {
                const exercise = EXERCISES.find((e) => e.id === id);
                const title = exercise?.title || "Syng med tonen";
                const step = SKILL_STEPS.find((s) => s.exerciseId === id);
                return (
                  <button
                    className="exercise-option"
                    key={id}
                    onClick={() => onSelect(id)}
                    aria-label={`Vælg ${title}`}
                  >
                    <span
                      className="library-skill"
                      style={{
                        color:
                          skillColors[
                            SKILL_STEPS.find((s) => s.exerciseId === id)
                              ?.family || "support"
                          ],
                      }}
                    >
                      <SkillIcon
                        exerciseId={id}
                        size={40}
                        family={
                          SKILL_STEPS.find((s) => s.exerciseId === id)
                            ?.family || "support"
                        }
                      />
                    </span>
                    <span className="exercise-copy">
                      <strong>{title}</strong>
                      <span>
                        {exercise?.accompanied
                          ? `Niveau ${step?.tier} · fem forløb med score`
                          : exercise?.description ||
                            "Uden tidsgrænse · uden score"}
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
