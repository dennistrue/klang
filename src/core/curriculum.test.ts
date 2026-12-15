import { describe, it, expect } from "vitest";
import {
  SKILL_STEPS,
  CHAPTERS,
  stepById,
  historicalStepById,
  stepRound,
  pathProgress,
  medalRule,
  stepRequirement,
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
import { variedHistoryKey, isPracticeContext, sequenceName } from "./practice";
import { makeStepPlan } from "./plans";
import { midiToHz } from "./exercises";
import { makeEvidence, validEvidence } from "./evidence";
import { attempt, range, passedThrough, seeded } from "./learning.test-helper";

describe("shared path progression", () => {
  it("opens the next chapter on one first bronze, with or without support", () => {
    const initial = pathProgress([], range);
    for (const x of initial.steps) expect(x.open).toBe(x.step.chapter === 0);
    expect(currentStep([], range).id).toBe("match-1");
    expect(initial.chapters.map((c) => c.required)).toEqual([1, 1, 2, 2, 2, 2]);
    for (const id of ["match-1", "support-1"]) {
      const history = [attempt(id, "C4", 65)];
      expect(chapterProgress(0, history, range)).toMatchObject({
        completed: 1,
        required: 1,
        passed: true,
      });
      const path = pathProgress(history, range);
      expect(path.chapters[1].nodes.every((n) => n.open)).toBe(true);
      expect(path.focus?.step.id).toBe("interval-1");
      expect(chapterUnlocked(2, history, range)).toBe(false);
    }
    const closed = pathProgress([attempt("match-1", "C4", 49)], range);
    expect(closed.chapters[1].open).toBe(false);
  });
  it("offers a choice of core steps and no compulsory headphone steps", () => {
    const history = passedThrough(0);
    for (const n of ["C4", "E4", "F4"]) history.push(attempt("support-2", n));
    expect(chapterUnlocked(2, history, range)).toBe(false);
    history.push(
      attempt("interval-1", "C4 → D4", 55),
      attempt("interval-1", "E4 → F4", 55),
    );
    expect(chapterUnlocked(2, history, range)).toBe(true);
    history.push(attempt("hold-2", "D4", 65), attempt("hold-2", "F4", 65));
    expect(chapterUnlocked(3, history, range)).toBe(false);
    history.push(
      attempt("interval-2", "C4 → G4", 65),
      attempt("interval-2", "G4 → C4", 65),
    );
    expect(chapterUnlocked(3, history, range)).toBe(true);
    const complete = pathProgress(passedThrough(5), range);
    expect(complete.complete).toBe(true);
    expect(complete.focus).toBeUndefined();
    expect(complete.chapters.every((c) => c.open)).toBe(true);
  });
  it("lets a singer follow the suggested path without headphones at every training range width", () => {
    const random = seeded(9939);
    for (let width = 0; width <= 48; width++) {
      // Alternate the bottom and top edges, including a one-note range.
      const low = width % 2 ? 84 - width : 36;
      const voice = { low, high: low + width };
      const h: ReturnType<typeof attempt>[] = [];
      for (let i = 0; i < SKILL_STEPS.length; i++) {
        const path = pathProgress(h, voice);
        if (path.complete) break;
        expect(path.focus?.open).toBe(true);
        const s = path.focus!.step;
        expect(s.optional).toBeFalsy();
        expect(s.aids.piano).toBe("none");
        const plan = makeStepPlan(s, voice, h, "path", random);
        for (const [idx, t] of plan.tasks.entries()) {
          const a = attempt(s.id, sequenceName(t.targets));
          a.practice!.range = voice;
          a.practice!.curriculum!.session = plan.id;
          a.practice!.curriculum!.task = t.id;
          if (t.game) a.game!.signature = t.game.signature;
          // Fill only the requested vocal windows, including Missing Notes.
          const frames = t.targets.flatMap((n) =>
            Array.from({ length: Math.round(n.duration * 20) }, (_, j) => ({
              time: n.start + j * 0.05 + 0.025,
              hz: midiToHz(n.midi),
            })),
          );
          a.evidence = makeEvidence(stepExercise(s), t.targets, frames, {
            monitorLevel: 0,
            presentation: s.aids.visual,
            reference: "session",
            challenge: t.game,
          });
          expect(validEvidence(a.evidence)).toBe(true);
          a.metrics = a.evidence.take.metrics;
          expect(a.metrics.score).toBe(100);
          h.push(a);
          if (idx === 0 && medalRule(s).required > 1)
            expect(skillProgress(s, h, voice).passed).toBe(false);
        }
        expect(
          skillProgress(s, h, voice).medal,
          `${width} semitones, ${s.id}`,
        ).toBe("gold");
      }
      expect(pathProgress(h, voice).complete).toBe(true);
    }
  }, 30000);
  it("requires every available pitch when repeated single-note turns count", () => {
    const s = stepById("match-3")!;
    const compact = { low: 60, high: 61 };
    const h = Array.from({ length: 5 }, () => attempt(s.id, "C4", 100));
    h.forEach((a) => (a.practice!.range = compact));
    expect(stepRequirement(s, "bronze", compact)).toContain(
      "every available note",
    );
    expect(skillProgress(s, h, compact).passed).toBe(false);
    h[4].notes = "C♯4";
    expect(skillProgress(s, h, compact).medal).toBe("gold");
    h[4].practice!.curriculum!.task = h[3].practice!.curriculum!.task;
    expect(skillProgress(s, h, compact).medal).toBe("none");
  });
  it("distinguishes aids from skill and applies Self Check to multiple shapes", () => {
    expect(SKILL_STEPS).toHaveLength(30);
    expect(CHAPTERS).toHaveLength(6);
    expect(SKILL_STEPS.filter((s) => !s.optional)).toHaveLength(17);
    expect(
      SKILL_STEPS.filter((s) => !s.format)
        .map((s) => s.id)
        .sort(),
    ).toEqual(LEGACY_STEPS.map((s) => s.id).sort());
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
  it("awards level 3 bronze 3×75, silver 4×90, gold 5×95 with permanent achievements", () => {
    const s = stepById("match-3")!;
    for (const [score, count, medal] of [
      [75, 3, "bronze"],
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
    const s = stepById("match-3")!;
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
    const a = attempt(s.id);
    const forged = structuredClone(a);
    forged.id = "other";
    forged.notes = "D4";
    expect(skillProgress(s, [a, forged], range).attempts).toBe(1);
  });
  it("requires recent-window evidence, not three successes spread over failed attempts", () => {
    const h = [
      attempt("match-3", "C4"),
      ...Array.from({ length: 4 }, (_, i) => attempt("match-3", String(i), 0)),
      attempt("match-3", "D4"),
      attempt("match-3", "E4"),
    ];
    expect(skillProgress(stepById("match-3")!, h, range).passed).toBe(false);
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
      qualifiesForStep(stepById("hold-3")!, { ...m, stabilityCents: 19 }),
    ).toBe(false);
    expect(
      qualifiesForStep(stepById("attack-1")!, { ...m, onsetCents: 80 }),
    ).toBe(false);
    expect(
      qualifiesForStep(stepById("match-1")!, { ...m, coverage: 0.59 }),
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

it("retains chapter credit when a previously passed exercise no longer fits the range", () => {
  const h = passedThrough(2).filter(
    (a) => a.practice?.curriculum?.step !== "hold-2",
  );
  const path = pathProgress(h, { low: 60, high: 63 });
  expect(
    path.chapters[2].nodes.find((n) => n.step.id === "interval-2"),
  ).toMatchObject({
    fits: false,
    open: false,
    progress: { passed: true },
  });
  expect(path.chapters[2].passed).toBe(true);
  expect(path.chapters[3].open).toBe(true);
});
