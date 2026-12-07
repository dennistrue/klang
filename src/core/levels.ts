import { EXERCISES } from "./exercises";
import type { Exercise, Target, VoiceRange } from "./exercises";
import { GENERATOR_VERSION, makePracticeRound, sequenceName } from "./practice";
import { SCORING_VERSION } from "./scoring";
import type { Metrics } from "./scoring";
import type { Attempt } from "./storage";

export const LEVEL_PROTOCOL = 1;
export const REQUIRED_PASSES = 2;
export const LEVEL_SCORE = 80;
export const LEVEL_COVERAGE = 0.9;
export const LEVEL_ACCURACY = 25;
export type Level = {
  id: string;
  title: string;
  description: string;
  exercises: string[];
};
export const LEVELS: Level[] = [
  {
    id: "find",
    title: "Find dit leje",
    description: "Find tonen med støtte, og hold den selv.",
    exercises: ["guided-hold", "match", "hold"],
  },
  {
    id: "onset",
    title: "En sikker begyndelse",
    description: "Find, hold og ram tonen fra første lyd.",
    exercises: ["match", "hold", "attack"],
  },
  {
    id: "steps",
    title: "Små bevægelser",
    description: "Skift mellem toner, med og uden klaver.",
    exercises: ["guided-small", "small", "attack"],
  },
  {
    id: "jumps",
    title: "Større spring",
    description: "Bevar sikkerheden, når afstanden vokser.",
    exercises: ["small", "large", "hold"],
  },
  {
    id: "phrases",
    title: "Bind tonerne sammen",
    description: "Gå fra intervaller til små toneforløb.",
    exercises: ["guided-three", "three", "small"],
  },
  {
    id: "melodies",
    title: "Syng melodien",
    description: "Gengiv hele melodier med din stemme.",
    exercises: ["guided-melody", "melody", "three"],
  },
];
export const exerciseById = (id: string): Exercise =>
  EXERCISES.find((e) => e.id === id)!;
export function qualifiesForLevel(metrics: Metrics) {
  return (
    metrics.score >= LEVEL_SCORE &&
    metrics.coverage >= LEVEL_COVERAGE &&
    metrics.accuracyCents !== null &&
    metrics.accuracyCents <= LEVEL_ACCURACY
  );
}
export function levelProgress(
  level: Level,
  history: Attempt[],
  range: VoiceRange,
) {
  const passes = Object.fromEntries(
    level.exercises.map((id) => [id, new Set<string>()]),
  );
  for (const attempt of history) {
    const context = attempt.practice;
    if (
      context?.mode !== "varied" ||
      context.generator !== GENERATOR_VERSION ||
      context.level?.id !== level.id ||
      context.level.protocol !== LEVEL_PROTOCOL ||
      !context.level.firstAttempt ||
      attempt.version !== SCORING_VERSION ||
      context.range.low !== range.low ||
      context.range.high !== range.high ||
      !qualifiesForLevel(attempt.metrics)
    )
      continue;
    passes[attempt.exerciseId]?.add(attempt.notes);
  }
  const completed = Object.values(passes).reduce(
    (sum, notes) => sum + Math.min(REQUIRED_PASSES, notes.size),
    0,
  );
  const total = level.exercises.length * REQUIRED_PASSES;
  return { passes, completed, total, passed: completed === total };
}
export function levelUnlocked(
  index: number,
  history: Attempt[],
  range: VoiceRange,
) {
  return (
    index >= 0 &&
    index < LEVELS.length &&
    LEVELS.slice(0, index).every(
      (level) => levelProgress(level, history, range).passed,
    )
  );
}
export function nextLevelTask(
  level: Level,
  history: Attempt[],
  range: VoiceRange,
  previousId?: string,
  review = false,
  random: () => number = Math.random,
): { exercise: Exercise; targets: Target[] } {
  const progress = levelProgress(level, history, range);
  const pending = level.exercises.filter(
    (id) => review || progress.passes[id].size < REQUIRED_PASSES,
  );
  const pool = pending.filter((id) => id !== previousId);
  const available = pool.length
    ? pool
    : pending.length
      ? pending
      : level.exercises;
  const minimum = Math.min(...available.map((id) => progress.passes[id].size));
  const choices = review
    ? available
    : available.filter((id) => progress.passes[id].size === minimum);
  const id =
    choices[
      Math.min(choices.length - 1, Math.floor(random() * choices.length))
    ];
  const exercise = exerciseById(id);
  const recent = history
    .filter((a) => a.exerciseId === id)
    .slice(-20)
    .map((a) => a.notes);
  const variants = makePracticeRound(
    exercise,
    range,
    [...recent, ...progress.passes[id]],
    random,
  );
  const targets =
    variants.find((t) => !progress.passes[id].has(sequenceName(t))) ||
    variants[0];
  return { exercise, targets };
}
export function levelFeedback(metrics: Metrics, firstAttempt: boolean) {
  if (!firstAttempt)
    return "Gentagelsen er fri øvelse. Vælg Næste øvelse for et nyt forløb, der kan tælle med.";
  if (qualifiesForLevel(metrics)) return "Forløbet er godkendt til niveauet.";
  const missing = [];
  if (metrics.score < LEVEL_SCORE) missing.push(`mindst ${LEVEL_SCORE} point`);
  if (metrics.coverage < LEVEL_COVERAGE)
    missing.push("mindst 90 % tonedækning");
  if (metrics.accuracyCents === null || metrics.accuracyCents > LEVEL_ACCURACY)
    missing.push("højst 25 cents afvigelse");
  return `Ikke godkendt endnu. Målet er ${missing.join(" og ")}.`;
}
