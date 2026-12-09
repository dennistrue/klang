import { makeTargets } from "./exercises";
import type { Exercise, Target, VoiceRange } from "./exercises";
export const ROUND_LENGTH = 5;
const PATTERNS: Record<string, number[][]> = {
  small: [
    [0, 2],
    [2, 0],
    [0, 1],
    [0, 3],
    [3, 0],
  ],
  large: [
    [0, 7],
    [7, 0],
    [0, 5],
    [5, 0],
    [0, 6],
  ],
  three: [
    [0, 4, 7],
    [7, 4, 0],
    [0, 2, 4],
    [4, 2, 0],
    [0, 4, 2],
  ],
  melody: [
    [0, 2, 4, 7, 4],
    [7, 4, 2, 0, 2],
    [0, 4, 2, 5, 0],
    [4, 2, 0, 2, 4],
    [0, 2, 5, 4, 0],
  ],
};
/** A fixed bank keeps difficulty and exact-note history comparable across rounds.
 * Only the order changes. Entry zero preserves the original V1 tone sequence.
 */
export function makeVariants(
  exercise: Exercise,
  range: VoiceRange,
): Target[][] {
  const original = makeTargets(exercise, range);
  if (exercise.offsets.length === 1) {
    return [0.5, 0.15, 0.325, 0.675, 0.85].map((position) => [
      {
        ...original[0],
        midi: range.low + Math.floor((range.high - range.low) * position),
      },
    ]);
  }
  const patterns = PATTERNS[exercise.pattern || exercise.id];
  if (!patterns) throw new Error("This exercise has no note sequences.");
  const fitting = patterns.filter(
    (offsets) =>
      Math.max(...offsets) - Math.min(...offsets) <= range.high - range.low,
  );
  if (!fitting.length)
    throw new Error("This exercise needs a wider training range.");
  return Array.from({ length: ROUND_LENGTH }, (_, i) =>
    makeTargets({ ...exercise, offsets: fitting[i % fitting.length] }, range),
  );
}
export function makeRound(
  exercise: Exercise,
  range: VoiceRange,
  random: () => number = Math.random,
): Target[][] {
  const variants = makeVariants(exercise, range);
  for (let i = variants.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [variants[i], variants[j]] = [variants[j], variants[i]];
  }
  return variants;
}
