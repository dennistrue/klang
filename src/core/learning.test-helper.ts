import {
  historicalStepById,
  lessonProtocol,
  CURRICULUM_VERSION,
  SKILL_STEPS,
} from "./curriculum";
import type { Attempt } from "./storage";
export const range = { low: 55, high: 67 };
export function attempt(step = "match-1", notes = "C4", score = 100): Attempt {
  const s = historicalStepById(step)!,
    id = crypto.randomUUID();
  return {
    id,
    date: "2026-12-01T10:00:00Z",
    exerciseId: s.exerciseId,
    notes,
    key: notes,
    version: 2,
    ...(s.format
      ? {
          game: {
            version: 1 as const,
            format: s.format,
            signature: `${s.id}:${notes}`,
            signedCents: [0],
            noteCoverage: [1],
          },
        }
      : {}),
    visualFeedback: s.aids.visual === "after" ? "after" : undefined,
    practice: {
      mode: "varied",
      range: { ...range },
      generator: 1,
      curriculum: {
        step,
        tier: s.tier,
        version: CURRICULUM_VERSION,
        session: "session",
        task: id,
        source: "daily",
        protocol: lessonProtocol(s),
        aids: { ...s.aids },
      },
    },
    metrics: {
      score,
      coverage: 1,
      accuracy: score,
      stability: score,
      onset: score,
      accuracyCents: (100 - score) / 2,
      stabilityCents: 0,
      onsetCents: 0,
    },
  };
}
export function passedThrough(chapter: number, score = 80) {
  return SKILL_STEPS.filter((s) => s.chapter <= chapter && !s.optional).flatMap(
    (s) => ["C4", "D4", "E4", "F4", "G4"].map((n) => attempt(s.id, n, score)),
  );
}
export function seeded(initial = 123) {
  let seed = initial;
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
}
