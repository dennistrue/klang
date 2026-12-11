import { describe, it, expect } from "vitest";
import {
  SKILL_STEPS,
  CHAPTERS,
  stepById,
  historicalStepById,
  stepRound,
  stepExercise,
  stepUnlocked,
  chapterUnlocked,
  chapterProgress,
  skillProgress,
  qualifiesForStep,
  comparableAttempt,
  currentStep,
  lessonProtocol,
  LEGACY_STEPS,
} from "./curriculum";
import { variedHistoryKey, isPracticeContext } from "./practice";
import { attempt, range, passedThrough, seeded } from "./learning.test-helper";

describe("shared path progression", () => {
  it("opens a whole chapter, requiring bronze only on its required nodes", () => {
    for (const s of SKILL_STEPS)
      expect(stepUnlocked(s, [], range)).toBe(s.chapter === 0);
    expect(currentStep([], range).id).toBe("match-1");
    let history = passedThrough(0).filter(
      (a) => a.practice!.curriculum!.step !== "attack-1",
    );
    expect(chapterProgress(0, history, range)).toMatchObject({
      completed: 2,
      required: 3,
    });
    expect(chapterUnlocked(1, history, range)).toBe(false);
    history = [
      ...history,
      ...["C4", "D4", "E4"].map((n) => attempt("attack-1", n, 80)),
    ];
    expect(chapterUnlocked(1, history, range)).toBe(true);
    expect(chapterUnlocked(2, history, range)).toBe(false);
    for (const s of SKILL_STEPS.filter((s) => s.chapter === 1))
      expect(stepUnlocked(s, history, range)).toBe(true);
    expect(
      CHAPTERS.every((c) => chapterUnlocked(c.id, passedThrough(5), range)),
    ).toBe(true);
  });
  it("distinguishes aids from skill and applies Self Check to multiple shapes", () => {
    expect(SKILL_STEPS).toHaveLength(33);
    expect(CHAPTERS).toHaveLength(6);
    expect(SKILL_STEPS.filter((s) => !s.optional)).toHaveLength(20);
    expect(SKILL_STEPS.filter((s) => !s.format).map((s) => s.id)).toEqual(
      LEGACY_STEPS.map((s) => s.id),
    );
    expect(stepById("support-1")!.family).toBe("match");
    expect(stepById("support-2")!.family).toBe("interval");
    const checks = SKILL_STEPS.filter((s) => s.aids.selfCheck);
    expect(new Set(checks.map((s) => s.family))).toEqual(
      new Set(["match", "interval", "melody"]),
    );
    for (const s of checks)
      expect(s.aids).toEqual({
        piano: "none",
        visual: "after",
        selfCheck: true,
      });
  });
  it("awards exactly bronze 3×80, silver 4×90, gold 5×95 with permanent achievements", () => {
    const s = stepById("match-1")!;
    for (const [score, count, medal] of [
      [80, 3, "bronze"],
      [90, 4, "silver"],
      [95, 5, "gold"],
    ] as const) {
      const history = Array.from({ length: count }, (_, i) =>
        attempt(s.id, String(i), score),
      );
      expect(skillProgress(s, history, range).medal).toBe(medal);
      expect(
        skillProgress(
          s,
          history.map((a) => ({
            ...a,
            metrics: { ...a.metrics, score: score - 1 },
          })),
          range,
        ).medal,
      ).not.toBe(medal);
      const bad = Array.from({ length: 8 }, (_, i) =>
        attempt(s.id, `bad${i}`, 0),
      );
      expect(skillProgress(s, [...history, ...bad], range).medal).toBe(medal);
    }
  });
  it("replaces a repeated sequence with its latest result and deduplicates task credit", () => {
    const s = stepById("match-1")!;
    expect(
      skillProgress(
        s,
        Array.from({ length: 5 }, () => attempt(s.id, "C4")),
        range,
      ).completed,
    ).toBe(1);
    const h = [
      attempt(s.id, "C4"),
      attempt(s.id, "D4"),
      attempt(s.id, "C4", 0),
    ];
    expect(skillProgress(s, h, range).completed).toBe(1);
    const a = attempt();
    const forged = structuredClone(a);
    forged.id = "other";
    forged.notes = "D4";
    expect(skillProgress(s, [a, forged], range).attempts).toBe(1);
  });
  it("requires recent-window evidence, not three successes spread over failed attempts", () => {
    const h = [
      attempt("match-1", "C4"),
      ...Array.from({ length: 4 }, (_, i) => attempt("match-1", String(i), 0)),
      attempt("match-1", "D4"),
      attempt("match-1", "E4"),
    ];
    expect(skillProgress(stepById("match-1")!, h, range).passed).toBe(false);
  });
  it("migrates only equivalent legacy evidence to bronze, retaining old unlocked lessons", () => {
    const s = stepById("support-3")!;
    const h = Array.from({ length: 5 }, (_, i) => {
      const a = attempt(s.id, String(i));
      a.practice!.curriculum!.version = 1;
      delete a.practice!.curriculum!.protocol;
      delete a.practice!.curriculum!.aids;
      return a;
    });
    expect(skillProgress(s, h, range).medal).toBe("bronze");
    expect(stepUnlocked(s, h, range)).toBe(true);
    expect(chapterUnlocked(1, h, range)).toBe(false);
    expect(
      skillProgress(
        s,
        h.map((a) => ({ ...a, visualFeedback: "after" })),
        range,
      ).medal,
    ).toBe("none");
  });
  it("isolates range, level, protocol, aid preset and scoring; both entrances share credit", () => {
    const s = stepById("match-1")!,
      a = attempt();
    expect(comparableAttempt(s, a, range)).toBe(true);
    expect(comparableAttempt(s, a, { low: 60, high: 72 })).toBe(false);
    for (const mutate of [
      (a: ReturnType<typeof attempt>) => (a.version = 9),
      (a: ReturnType<typeof attempt>) => (a.practice!.curriculum!.tier = 2),
      (a: ReturnType<typeof attempt>) =>
        (a.practice!.curriculum!.protocol = "different"),
      (a: ReturnType<typeof attempt>) =>
        (a.practice!.curriculum!.aids!.piano = "throughout"),
      (a: ReturnType<typeof attempt>) => (a.visualFeedback = "after"),
    ]) {
      const b = structuredClone(a);
      mutate(b);
      expect(comparableAttempt(s, b, range)).toBe(false);
    }
    const h = ["daily", "path", "free"].map((source, i) => {
      const a = attempt(s.id, String(i), 80);
      a.practice!.curriculum!.source = source as "daily";
      return a;
    });
    expect(skillProgress(s, h, range).medal).toBe("bronze");
    expect(skillProgress(stepById("self-match-1")!, h, range).medal).toBe(
      "none",
    );
  });
  it("keeps V2 medals and previously open old lessons when new games are inserted", () => {
    const h = LEGACY_STEPS.filter(
      (s) => s.chapter === 0 && !s.optional,
    ).flatMap((s) =>
      ["C4", "D4", "E4", "F4", "G4"].map((n) => {
        const a = attempt(s.id, n, 100);
        a.practice!.curriculum!.version = 2;
        return a;
      }),
    );
    expect(skillProgress(stepById("match-1")!, h, range).medal).toBe("gold");
    expect(chapterUnlocked(1, h, range)).toBe(true);
    expect(stepUnlocked(stepById("match-2")!, h, range)).toBe(true);
    expect(stepUnlocked(stepById("melody-1")!, h, range)).toBe(true);
    expect(stepUnlocked(stepById("melody-1")!, h, { low: 56, high: 66 })).toBe(
      true,
    );
    expect(stepUnlocked(historicalStepById("glide-2")!, h, range)).toBe(false);
    expect(stepUnlocked(stepById("match-3")!, h, range)).toBe(false);
    const newEvidence = h.map((a) => ({
      ...a,
      practice: {
        ...a.practice!,
        curriculum: { ...a.practice!.curriculum!, version: 3 },
      },
    }));
    expect(stepUnlocked(stepById("melody-1")!, newEvidence, range)).toBe(false);
  });
  it("enforces the actual pitch, onset, stability and coverage gates", () => {
    const m = attempt().metrics;
    expect(
      qualifiesForStep(stepById("hold-1")!, { ...m, accuracyCents: 100 }),
    ).toBe(false);
    expect(
      qualifiesForStep(stepById("hold-3")!, { ...m, stabilityCents: 16 }),
    ).toBe(false);
    expect(
      qualifiesForStep(stepById("attack-1")!, { ...m, onsetCents: 80 }),
    ).toBe(false);
    expect(
      qualifiesForStep(stepById("match-1")!, { ...m, coverage: 0.89 }),
    ).toBe(false);
    expect(
      qualifiesForStep(
        stepById("match-1")!,
        { ...m, coverage: 0.94 },
        "silver",
      ),
    ).toBe(false);
  });
  it("generates five distinct bounded examples for every preset and difficulty", () => {
    for (const r of [{ low: 36, high: 43 }, range, { low: 77, high: 84 }])
      for (const s of SKILL_STEPS.filter((s) => !s.format)) {
        const tasks = stepRound(s, r, [], seeded());
        expect(
          new Set(tasks.map((ts) => ts.map((n) => n.midi).join(","))).size,
        ).toBe(5);
        for (const targets of tasks)
          for (const n of targets) {
            expect(n.midi).toBeGreaterThanOrEqual(r.low);
            expect(n.midi).toBeLessThanOrEqual(r.high);
            expect(n.duration).toBe(stepExercise(s).seconds);
          }
      }
    expect(stepExercise(stepById("hold-3")!).seconds).toBe(7);
    expect(stepExercise(stepById("melody-3")!).seconds).toBe(0.8);
    expect(lessonProtocol(stepById("match-1")!)).not.toBe(
      lessonProtocol(stepById("self-match-1")!),
    );
  });
  it("retains comparison groups and validates optional aid metadata", () => {
    const a = attempt(),
      b = attempt("match-2");
    expect(variedHistoryKey(a)).not.toBe(variedHistoryKey(b));
    expect(isPracticeContext(a.practice)).toBe(true);
    const bad = structuredClone(a.practice)!;
    bad.curriculum!.aids!.selfCheck = "yes" as unknown as boolean;
    expect(isPracticeContext(bad)).toBe(false);
  });
});
