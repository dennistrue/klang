import { ChevronRight } from "./Icons";
import { EXERCISES, noteName, exerciseFitsRange } from "../core/exercises";
import type { VoiceRange } from "../core/exercises";
import { SKILL_STEPS } from "../core/curriculum";
import { SkillIcon, skillColors } from "./SkillIcon";
const groups = [
  {
    title: "With support",
    ids: ["guided-hold", "guided-small", "guided-three", "guided-melody"],
  },
  { title: "Single notes", ids: ["match", "hold", "attack"] },
  {
    title: "Intervals & melodies",
    ids: ["small", "large", "three", "melody"],
  },
  { title: "Free warm-up", ids: ["follow"] },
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
        <h1>Make it your own.</h1>
        <a className="range-chip desktop-range" href="#indstillinger">
          {noteName(range.low)}–{noteName(range.high)}
        </a>
      </div>
      <div className="library-toolbar">
        <span>Choose an exercise</span>
      </div>
      <p className="library-description">
        Pick a skill. Five varied sequences in one continuous session.
      </p>
      <div className="exercise-groups">
        {groups.map((group) => (
          <section className="exercise-group" key={group.title}>
            <h2>{group.title}</h2>
            <div className="exercise-list">
              {group.ids.map((id) => {
                const exercise = EXERCISES.find((e) => e.id === id);
                const title = exercise?.title || "Sing along";
                const step = SKILL_STEPS.find((s) => s.exerciseId === id);
                return (
                  <button
                    className="exercise-option"
                    key={id}
                    disabled={!!exercise && !exerciseFitsRange(exercise, range)}
                    onClick={() => onSelect(id)}
                    aria-label={`Choose ${title}`}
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
                        size={46}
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
                          ? `Level ${step?.tier} · five scored sequences`
                          : exercise?.description || "No time limit · no score"}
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
