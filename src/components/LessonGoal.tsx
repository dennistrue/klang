import {
  stepRequirement,
  medalRule,
  type SkillStep,
  type skillProgress,
} from "../core/curriculum";
import type { VoiceRange } from "../core/exercises";

export function LessonGoal({
  step,
  progress,
  range,
}: {
  step: SkillStep;
  progress: ReturnType<typeof skillProgress>;
  range: VoiceRange;
}) {
  if (progress.medal === "gold") return null;
  const { nextMedal, towardNext, needed } = progress;
  const rule = medalRule(step, nextMedal);
  return (
    <details className="help-details lesson-goal">
      <summary>
        <span className={`medal-text ${nextMedal}`}>{nextMedal}</span>
        <span>
          {towardNext} of {needed} ·{" "}
          {rule.firstMatch ? "1s on target" : `Score ${rule.score}+`}
        </span>
      </summary>
      <p>{stepRequirement(step, nextMedal, range)}</p>
    </details>
  );
}
