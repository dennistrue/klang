import { describe, expect, it } from "vitest";
import {
  LEVELS,
  LEVEL_PROTOCOL,
  levelProgress,
  levelUnlocked,
  nextLevelTask,
  qualifiesForLevel,
} from "./levels";
import { GENERATOR_VERSION, sequenceName } from "./practice";
import { SCORING_VERSION } from "./scoring";
import type { Metrics } from "./scoring";
import type { Attempt } from "./storage";

const range = { low: 55, high: 67 };
const metrics: Metrics = {
  score: 80,
  coverage: 0.9,
  accuracyCents: 25,
  stabilityCents: 10,
  onsetCents: 10,
  accuracy: 80,
  stability: 80,
  onset: 80,
};
function pass(exerciseId: string, notes: string, level = LEVELS[0]): Attempt {
  return {
    id: `${exerciseId}-${notes}`,
    date: "2026-12-07T10:00:00Z",
    exerciseId,
    notes,
    key: notes,
    version: SCORING_VERSION,
    metrics,
    practice: {
      mode: "varied",
      range,
      generator: GENERATOR_VERSION,
      level: { id: level.id, protocol: LEVEL_PROTOCOL, firstAttempt: true },
    },
  };
}
const completed = (level = LEVELS[0]) =>
  level.exercises.flatMap((id) => [
    pass(id, "C4", level),
    pass(id, "D4", level),
  ]);

describe("level mastery", () => {
  it("includes the exact boundary, but requires score, coverage and accuracy together", () => {
    expect(qualifiesForLevel(metrics)).toBe(true);
    for (const change of [
      { score: 79.99 },
      { coverage: 0.899 },
      { accuracyCents: 25.01 },
      { accuracyCents: null },
    ])
      expect(qualifiesForLevel({ ...metrics, ...change })).toBe(false);
  });
  it("needs two different sequences for every skill, not just six high scores", () => {
    const history = completed();
    expect(levelProgress(LEVELS[0], history, range)).toMatchObject({
      completed: 6,
      total: 6,
      passed: true,
    });
    expect(levelProgress(LEVELS[0], history.slice(1), range)).toMatchObject({
      completed: 5,
      passed: false,
    });
    expect(
      levelProgress(
        LEVELS[0],
        Array.from({ length: 6 }, (_, i) => pass("hold", `note${i}`)),
        range,
      ).completed,
    ).toBe(2);
    const duplicates = LEVELS[0].exercises.flatMap((id) => [
      pass(id, "C4"),
      { ...pass(id, "C4"), id: "another", key: "other-calibration" },
    ]);
    expect(levelProgress(LEVELS[0], duplicates, range).completed).toBe(3);
  });
  it("does not award retries, unrelated skills, free practice or incompatible protocols", () => {
    const valid = pass("hold", "C4"),
      p = valid.practice!;
    const invalid: Attempt[] = [
      { ...valid, practice: undefined },
      { ...valid, exerciseId: "large" },
      { ...valid, version: SCORING_VERSION - 1 },
      { ...valid, practice: { ...p, mode: "fixed" } },
      { ...valid, practice: { ...p, generator: GENERATOR_VERSION + 1 } },
      { ...valid, practice: { ...p, level: undefined } },
      {
        ...valid,
        practice: { ...p, level: { ...p.level!, firstAttempt: false } },
      },
      { ...valid, practice: { ...p, level: { ...p.level!, id: "onset" } } },
      {
        ...valid,
        practice: {
          ...p,
          level: { ...p.level!, protocol: LEVEL_PROTOCOL + 1 },
        },
      },
    ];
    expect(levelProgress(LEVELS[0], invalid, range).completed).toBe(0);
    expect(levelProgress(LEVELS[0], [...invalid, valid], range).completed).toBe(
      1,
    );
  });
  it("keeps independent register progress and restores it when returning", () => {
    const history = completed();
    expect(
      levelProgress(LEVELS[0], history, { low: 56, high: 68 }).completed,
    ).toBe(0);
    expect(levelProgress(LEVELS[0], history, range).passed).toBe(true);
  });
  it("opens each level only after all predecessors, including direct routes", () => {
    expect(levelUnlocked(0, [], range)).toBe(true);
    expect(levelUnlocked(1, [], range)).toBe(false);
    expect(levelUnlocked(1, completed(), range)).toBe(true);
    expect(levelUnlocked(2, completed(LEVELS[1]), range)).toBe(false);
    expect(
      levelUnlocked(2, [...completed(), ...completed(LEVELS[1])], range),
    ).toBe(true);
    expect(levelUnlocked(-1, [], range)).toBe(false);
    expect(levelUnlocked(LEVELS.length, LEVELS.flatMap(completed), range)).toBe(
      false,
    );
  });
});

describe("mixed level tasks", () => {
  it("mixes skills and prefers those with fewer approved sequences", () => {
    const first = nextLevelTask(
      LEVELS[0],
      [],
      range,
      undefined,
      false,
      () => 0.99999,
    );
    const next = nextLevelTask(
      LEVELS[0],
      [],
      range,
      first.exercise.id,
      false,
      () => 0.99999,
    );
    expect(next.exercise.id).not.toBe(first.exercise.id);
    const history = [pass("hold", "C4"), pass("match", "C4")];
    expect(
      nextLevelTask(LEVELS[0], history, range, undefined, false, () => 0.99999)
        .exercise.id,
    ).toBe("guided-hold");
  });
  it("keeps targeting the missing skill and avoids already approved notes", () => {
    const history = completed().filter(
      (a) => !(a.exerciseId === "match" && a.notes === "D4"),
    );
    const task = nextLevelTask(
      LEVELS[0],
      history,
      range,
      "match",
      false,
      () => 0.99999,
    );
    expect(task.exercise.id).toBe("match");
    expect(sequenceName(task.targets)).not.toBe("C4");
  });
  it("can complete every level with distinct in-register first attempts and revisit all skills", () => {
    for (const level of LEVELS) {
      const history: Attempt[] = [];
      let previous: string | undefined;
      for (let i = 0; i < 6; i++) {
        const task = nextLevelTask(
          level,
          history,
          range,
          previous,
          false,
          () => 0.99999,
        );
        task.targets.forEach((t) => {
          expect(t.midi).toBeGreaterThanOrEqual(range.low);
          expect(t.midi).toBeLessThanOrEqual(range.high);
        });
        history.push(pass(task.exercise.id, sequenceName(task.targets), level));
        previous = task.exercise.id;
      }
      expect(levelProgress(level, history, range).passed).toBe(true);
      for (const id of level.exercises)
        expect(
          nextLevelTask({ ...level, exercises: [id] }, history, range, id, true)
            .exercise.id,
        ).toBe(id);
    }
  });
});
