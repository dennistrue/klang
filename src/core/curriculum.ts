import { EXERCISES } from "./exercises";
import type { Exercise, Target, VoiceRange } from "./exercises";
import { makePracticeRound, sequenceName, GENERATOR_VERSION } from "./practice";
import { SCORING_VERSION } from "./scoring";
import type { Metrics } from "./scoring";
import type { Attempt } from "./storage";
export const CURRICULUM_VERSION = 1;
export type SkillFamily =
  "match" | "hold" | "attack" | "interval" | "melody" | "support";
export type SkillStep = {
  id: string;
  family: SkillFamily;
  tier: number;
  exerciseId: string;
  title: string;
  description: string;
  seconds?: number;
  central?: boolean;
  optional?: boolean;
};
const step = (
  family: SkillFamily,
  tier: number,
  exerciseId: string,
  title: string,
  description: string,
  extra: Partial<SkillStep> = {},
): SkillStep => ({
  id: `${family}-${tier}`,
  family,
  tier,
  exerciseId,
  title,
  description,
  ...extra,
});
export const SKILL_STEPS: SkillStep[] = [
  step(
    "support",
    1,
    "guided-hold",
    "Syng med klaver",
    "Find ro på én tone med klaverstøtte.",
    { optional: true, central: true },
  ),
  step(
    "match",
    1,
    "match",
    "Find tonen",
    "Enkelttoner i et behageligt område midt i dit register.",
    { central: true },
  ),
  step("hold", 1, "hold", "Hold tonen", "Hold tonen roligt i tre sekunder.", {
    seconds: 3,
    central: true,
  }),
  step("attack", 1, "attack", "Ram tonen", "Find tonen fra den første lyd.", {
    central: true,
  }),
  step(
    "support",
    2,
    "guided-small",
    "Syng med klaver",
    "Følg to toner med klaverstøtte.",
    { optional: true },
  ),
  step(
    "interval",
    1,
    "small",
    "Intervaller",
    "Små spring på 1–3 halvtoner, både op og ned.",
  ),
  step(
    "match",
    2,
    "match",
    "Find tonen",
    "Flere mulige toner over hele dit valgte register.",
  ),
  step(
    "hold",
    2,
    "hold",
    "Hold tonen",
    "Hold tonen i fem sekunder med mindre variation.",
  ),
  step(
    "support",
    3,
    "guided-three",
    "Syng med klaver",
    "Følg tre toner med klaverstøtte.",
    { optional: true },
  ),
  step(
    "interval",
    2,
    "large",
    "Intervaller",
    "Større spring på 4–7 halvtoner i begge retninger.",
  ),
  step(
    "melody",
    1,
    "three",
    "Melodier",
    "Gengiv tre toner med forskellige bevægelser.",
  ),
  step(
    "attack",
    2,
    "attack",
    "Ram tonen",
    "Sikre ansatser på nye toner i hele dit register.",
  ),
  step(
    "match",
    3,
    "match",
    "Find tonen",
    "Toner i hele registeret med højst 15 cents afvigelse.",
  ),
  step(
    "hold",
    3,
    "hold",
    "Hold tonen",
    "Hold i syv sekunder med endnu mindre variation.",
    { seconds: 7 },
  ),
  step(
    "interval",
    3,
    "large",
    "Intervaller",
    "Større spring i et hurtigere tempo.",
    { seconds: 1.2 },
  ),
  step(
    "support",
    4,
    "guided-melody",
    "Syng med klaver",
    "Følg hele melodier med klaverstøtte.",
    { optional: true },
  ),
  step(
    "melody",
    2,
    "melody",
    "Melodier",
    "Gengiv fem toner og flere retningsskift.",
  ),
  step(
    "melody",
    3,
    "melody",
    "Melodier",
    "Fem toner i et hurtigere tempo og med mere præcision.",
    { seconds: 0.8 },
  ),
];
export function stepById(id: string) {
  return SKILL_STEPS.find((s) => s.id === id);
}
export function stepExercise(s: SkillStep): Exercise {
  const base = EXERCISES.find((e) => e.id === s.exerciseId)!;
  return { ...base, seconds: s.seconds ?? base.seconds };
}
export function stepRange(s: SkillStep, range: VoiceRange): VoiceRange {
  if (!s.central || range.high - range.low <= 7) return range;
  const low = Math.floor((range.low + range.high - 7) / 2);
  return { low, high: low + 7 };
}
export function stepRound(
  s: SkillStep,
  range: VoiceRange,
  recent: string[] = [],
  random = Math.random,
): Target[][] {
  return makePracticeRound(
    stepExercise(s),
    stepRange(s, range),
    recent,
    random,
  );
}
export function qualifiesForStep(s: SkillStep, m: Metrics) {
  const accuracy = s.tier >= 3 ? 15 : s.tier === 2 ? 25 : 35;
  return (
    m.score >= 80 &&
    m.coverage >= 0.9 &&
    m.accuracyCents !== null &&
    m.accuracyCents <= accuracy &&
    (s.family !== "hold" ||
      (m.stabilityCents !== null &&
        m.stabilityCents <= [30, 20, 15][Math.min(2, s.tier - 1)]))
  );
}
export function stepRequirement(s: SkillStep) {
  const cents = s.tier >= 3 ? 15 : s.tier === 2 ? 25 : 35;
  return `Mindst 80 point, 90 % tonedækning og højst ${cents} cents afvigelse${s.family === "hold" ? ` samt højst ${[30, 20, 15][Math.min(2, s.tier - 1)]} cents variation` : ""}.`;
}
/** A pass is permanent once any window of five distinct sequences contains
 * three passing performances. Repeating one note cannot fill multiple slots. */
export function skillProgress(
  s: SkillStep,
  history: Attempt[],
  range: VoiceRange,
) {
  let recent: Attempt[] = [],
    passed = false;
  for (const a of history) {
    const p = a.practice;
    if (
      p?.curriculum?.step !== s.id ||
      p.curriculum.version !== CURRICULUM_VERSION ||
      p.curriculum.tier !== s.tier ||
      p.generator !== GENERATOR_VERSION ||
      a.version !== SCORING_VERSION ||
      p.range.low !== range.low ||
      p.range.high !== range.high ||
      a.exerciseId !== s.exerciseId
    )
      continue;
    recent = [...recent.filter((old) => old.notes !== a.notes), a].slice(-5);
    if (recent.filter((a) => qualifiesForStep(s, a.metrics)).length >= 3)
      passed = true;
  }
  const completed = passed
    ? 3
    : Math.min(3, recent.filter((a) => qualifiesForStep(s, a.metrics)).length);
  return {
    passed,
    completed,
    attempts: recent.length,
    best: recent.length
      ? Math.max(...recent.map((a) => a.metrics.score))
      : null,
  };
}
export function stepUnlocked(
  s: SkillStep,
  history: Attempt[],
  range: VoiceRange,
) {
  const i = SKILL_STEPS.indexOf(s);
  // Keep access to previously mastered piano steps when changing their prerequisites.
  if (
    i >= 0 &&
    s.family === "support" &&
    skillProgress(s, history, range).passed
  )
    return true;
  return (
    i >= 0 &&
    SKILL_STEPS.slice(0, i)
      .filter((previous) =>
        s.family === "support"
          ? previous.family === "support"
          : !previous.optional,
      )
      .every((s) => skillProgress(s, history, range).passed)
  );
}
export function currentStep(
  history: Attempt[],
  range: VoiceRange,
  includeSupport = false,
) {
  return (
    SKILL_STEPS.find(
      (s) =>
        (includeSupport || !s.optional) &&
        !skillProgress(s, history, range).passed &&
        stepUnlocked(s, history, range),
    ) || SKILL_STEPS.at(-1)!
  );
}
export const stepSequence = sequenceName;
