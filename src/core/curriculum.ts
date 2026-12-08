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
    "Sing with piano",
    "Settle into one note with piano support.",
    { optional: true, central: true },
  ),
  step(
    "match",
    1,
    "match",
    "Match pitch",
    "Single notes in a comfortable area near the middle of your range.",
    { central: true },
  ),
  step(
    "hold",
    1,
    "hold",
    "Hold steady",
    "Hold the note steadily for three seconds.",
    {
      seconds: 3,
      central: true,
    },
  ),
  step(
    "attack",
    1,
    "attack",
    "Start on pitch",
    "Find the pitch from your very first sound.",
    {
      central: true,
    },
  ),
  step(
    "support",
    2,
    "guided-small",
    "Sing with piano",
    "Follow two notes with piano support.",
    { optional: true },
  ),
  step(
    "interval",
    1,
    "small",
    "Intervals",
    "Small steps of 1–3 semitones, both up and down.",
  ),
  step(
    "match",
    2,
    "match",
    "Match pitch",
    "More possible notes across your whole selected range.",
  ),
  step(
    "hold",
    2,
    "hold",
    "Hold steady",
    "Hold the note for five seconds with less variation.",
  ),
  step(
    "support",
    3,
    "guided-three",
    "Sing with piano",
    "Follow three notes with piano support.",
    { optional: true },
  ),
  step(
    "interval",
    2,
    "large",
    "Intervals",
    "Larger leaps of 4–7 semitones in both directions.",
  ),
  step(
    "melody",
    1,
    "three",
    "Melodies",
    "Repeat three notes moving in different directions.",
  ),
  step(
    "attack",
    2,
    "attack",
    "Start on pitch",
    "Confident onsets on new notes across your whole range.",
  ),
  step(
    "match",
    3,
    "match",
    "Match pitch",
    "Notes across your whole range with at most 15 cents of deviation.",
  ),
  step(
    "hold",
    3,
    "hold",
    "Hold steady",
    "Hold for seven seconds with even less variation.",
    { seconds: 7 },
  ),
  step("interval", 3, "large", "Intervals", "Larger leaps at a faster pace.", {
    seconds: 1.2,
  }),
  step(
    "support",
    4,
    "guided-melody",
    "Sing with piano",
    "Follow whole melodies with piano support.",
    { optional: true },
  ),
  step(
    "melody",
    2,
    "melody",
    "Melodies",
    "Repeat five notes with more changes in direction.",
  ),
  step(
    "melody",
    3,
    "melody",
    "Melodies",
    "Five notes at a faster pace and with greater accuracy.",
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
  return `At least 80 points, 90% pitch coverage and at most ${cents} cents of deviation${s.family === "hold" ? ` and at most ${[30, 20, 15][Math.min(2, s.tier - 1)]} cents of variation` : ""}.`;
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
