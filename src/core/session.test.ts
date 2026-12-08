import { describe, it, expect, vi } from "vitest";
import { sessionTimeline, sessionPosition } from "./session";
import { CaptureQueue, type CapturePacket } from "./capture";
import {
  stepById,
  stepExercise,
  stepRound,
  SKILL_STEPS,
  skillProgress,
  stepUnlocked,
  qualifiesForStep,
  currentStep,
  CURRICULUM_VERSION,
} from "./curriculum";
import {
  makeDailyPlan,
  makeStepPlan,
  planSeconds,
  completedTasks,
  dailyPlan,
  PLAN_VERSION,
} from "./plans";
import { variedHistoryKey, isPracticeContext } from "./practice";
import type { Attempt } from "./storage";
const range = { low: 55, high: 67 };
function attempt(step = "match-1", notes = "C4", score = 100): Attempt {
  const s = stepById(step)!;
  return {
    id: crypto.randomUUID(),
    date: new Date().toISOString(),
    exerciseId: s.exerciseId,
    notes,
    key: notes,
    version: 2,
    practice: {
      mode: "varied",
      range,
      generator: 1,
      curriculum: {
        step,
        tier: s.tier,
        version: 1,
        session: "session",
        task: notes,
        source: "daily",
      },
    },
    metrics: {
      score,
      coverage: 1,
      accuracy: score,
      stability: score,
      onset: score,
      accuracyCents: score === 100 ? 0 : 100,
      stabilityCents: 0,
      onsetCents: 0,
    },
  };
}
let seed = 123;
function random() {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 2 ** 32;
}
describe("continuous audio windows", () => {
  it("keeps reference, preparation, singing and rest in separate exact intervals", () => {
    const w = sessionTimeline([
      { targets: [{ midi: 60, start: 0, duration: 3 }] },
      { targets: [{ midi: 62, start: 0, duration: 5 }], restAfter: 6 },
    ]);
    expect(w).toEqual([
      { index: 0, reference: 2, sing: 6.5, end: 9.5, next: 11.5, duration: 3 },
      { index: 1, reference: 11.5, sing: 18, end: 23, next: 23, duration: 5 },
    ]);
    for (const [t, p] of [
      [0, "ready"],
      [2, "reference"],
      [5, "prepare"],
      [6.5, "singing"],
      [9.5, "rest"],
      [11.5, "reference"],
      [23, "finished"],
    ] as const)
      expect(sessionPosition(w, t).phase).toBe(p);
    expect(sessionPosition(w, 6).time).toBe(-0.5);
  });
  for (const rate of [44100, 48000])
    it(`records all samples, including final partial quantum, without reference or rest at ${rate}Hz`, () => {
      const windows = [
        { startFrame: Math.ceil(0.157 * rate), duration: 0.123 },
        { startFrame: Math.ceil(0.49 * rate), duration: 0.31 },
        { startFrame: Math.ceil(1.13 * rate), duration: 0.6 },
      ];
      const queue = new CaptureQueue(rate, windows),
        packets: CapturePacket[] = [];
      for (let offset = 0; offset < rate * 2; offset += 128) {
        const input = Float32Array.from({ length: 128 }, (_, i) => offset + i);
        queue.push(input, offset, (p) => packets.push(p));
      }
      for (let i = 0; i < windows.length; i++) {
        const p = packets.filter((p) => p.window === i),
          pcm = p.flatMap((p) => Array.from(p.pcm));
        expect(p.filter((p) => p.done)).toHaveLength(1);
        expect(pcm.length).toBe(Math.round(windows[i].duration * rate));
        expect(pcm[0]).toBe(windows[i].startFrame);
        expect(pcm.at(-1)).toBe(windows[i].startFrame + pcm.length - 1);
        expect(new Set(p.map((p) => p.time)).size).toBe(p.length);
      }
    });
});
describe("recurring skill progression", () => {
  it("starts piano practice immediately and unlocks each piano tier through piano results", () => {
    expect(SKILL_STEPS[0].id).toBe("support-1");
    expect(currentStep([], range).id).toBe("match-1");
    expect(currentStep([], range, true).id).toBe("support-1");
    const history: Attempt[] = [];
    for (let tier = 1; tier <= 4; tier++) {
      const step = stepById(`support-${tier}`)!;
      expect(stepUnlocked(step, history, range)).toBe(true);
      if (tier < 4) {
        const next = stepById(`support-${tier + 1}`)!;
        expect(stepUnlocked(next, history, range)).toBe(false);
        history.push(attempt(step.id, "A"), attempt(step.id, "B"));
        expect(stepUnlocked(next, history, range)).toBe(false);
        history.push(attempt(step.id, "C"));
        expect(stepUnlocked(next, history, range)).toBe(true);
      }
    }
    expect(stepUnlocked(stepById("match-1")!, history, range)).toBe(true);
    expect(stepUnlocked(stepById("hold-1")!, history, range)).toBe(false);
    expect(skillProgress(stepById("match-1")!, history, range).completed).toBe(
      0,
    );
    expect(CURRICULUM_VERSION).toBe(1);
  });
  it("retains access and credit for previously mastered optional piano tiers", () => {
    const history = ["A", "B", "C"].map((n) => attempt("support-3", n));
    expect(skillProgress(stepById("support-3")!, history, range).passed).toBe(
      true,
    );
    expect(stepUnlocked(stepById("support-3")!, history, range)).toBe(true);
    expect(stepUnlocked(stepById("support-4")!, history, range)).toBe(false);
  });
  it("all tiers generate five distinct in-range tasks and change real difficulty", () => {
    for (const r of [{ low: 36, high: 43 }, range, { low: 77, high: 84 }])
      for (const s of SKILL_STEPS) {
        const tasks = stepRound(s, r, [], random);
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
    expect(stepExercise(stepById("hold-1")!).seconds).toBe(3);
    expect(stepExercise(stepById("hold-3")!).seconds).toBe(7);
    expect(stepExercise(stepById("melody-3")!).seconds).toBe(0.8);
  });
  it("needs three different sequences, replaces repeats, and retains an earned pass", () => {
    const s = stepById("match-1")!;
    expect(
      skillProgress(s, [attempt(), attempt(), attempt()], range).completed,
    ).toBe(1);
    const hist = [
      attempt("match-1", "C4"),
      attempt("match-1", "D4"),
      attempt("match-1", "C4", 0),
    ];
    expect(skillProgress(s, hist, range).completed).toBe(1);
    hist.push(attempt("match-1", "E4"), attempt("match-1", "F4"));
    expect(skillProgress(s, hist, range).passed).toBe(true);
    for (let i = 0; i < 8; i++) hist.push(attempt("match-1", String(i), 0));
    expect(skillProgress(s, hist, range).passed).toBe(true);
  });
  it("requires three within a five-sequence window and separates range, tier and protocol", () => {
    const s = stepById("match-1")!,
      h = [
        attempt("match-1", "A"),
        ...Array.from({ length: 4 }, (_, i) =>
          attempt("match-1", String(i), 0),
        ),
        attempt("match-1", "B"),
        attempt("match-1", "C"),
      ];
    expect(skillProgress(s, h, range).passed).toBe(false);
    expect(skillProgress(s, h, { low: 60, high: 72 }).completed).toBe(0);
    const invalid = attempt();
    invalid.practice!.curriculum!.version = 9;
    expect(skillProgress(s, [invalid], range).completed).toBe(0);
    expect(
      skillProgress(stepById("match-2")!, [attempt()], range).completed,
    ).toBe(0);
  });
  it("optional headphone steps never block required steps; daily and free results share credit", () => {
    const hist = ["match-1", "hold-1", "attack-1"].flatMap((id) =>
      ["C4", "D4", "E4"].map((n) => attempt(id, n)),
    );
    hist[0].practice!.curriculum!.source = "free";
    expect(stepUnlocked(stepById("interval-1")!, hist, range)).toBe(true);
    expect(stepUnlocked(stepById("match-2")!, hist, range)).toBe(false);
  });
  it("quality gates reject silence and require tighter accuracy and stability later", () => {
    const m = attempt().metrics;
    expect(
      qualifiesForStep(stepById("match-1")!, { ...m, coverage: 0.89 }),
    ).toBe(false);
    expect(
      qualifiesForStep(stepById("match-3")!, { ...m, accuracyCents: 16 }),
    ).toBe(false);
    expect(
      qualifiesForStep(stepById("hold-3")!, { ...m, stabilityCents: 16 }),
    ).toBe(false);
    expect(
      qualifiesForStep(stepById("hold-1")!, { ...m, stabilityCents: 16 }),
    ).toBe(true);
  });
  it("preserves legacy comparison keys and separates difficulty in new trends", () => {
    const a = attempt(),
      b = attempt("match-2");
    expect(variedHistoryKey(a)).not.toBe(variedHistoryKey(b));
    expect(variedHistoryKey({ ...a, visualFeedback: "after" })).toBe(
      `${variedHistoryKey(a)}:no-visual`,
    );
    delete a.practice!.curriculum;
    expect(variedHistoryKey(a)).toBe("varied:g1:55-67:v2:match");
    expect(isPracticeContext(b.practice)).toBe(true);
    b.practice!.curriculum!.tier = NaN;
    expect(isPracticeContext(b.practice)).toBe(false);
  });
});
describe("adaptive daily practice", () => {
  it("guarantees two varied piano rounds at the next supported tier, including advanced histories", () => {
    for (let tier = 1; tier <= 4; tier++) {
      for (const masteredMain of [false, true]) {
        const history = SKILL_STEPS.filter((s) =>
          s.family === "support" ? s.tier < tier : masteredMain,
        ).flatMap((s) => ["A", "B", "C"].map((n) => attempt(s.id, n)));
        for (const rng of [() => 0, () => 0.999999, random]) {
          const plan = makeDailyPlan(range, history, true, rng);
          expect(Math.abs(planSeconds(plan.tasks) - 600)).toBeLessThan(12);
          const supported = plan.tasks.filter(
            (t) => t.step === `support-${tier}`,
          );
          expect(supported.length).toBeGreaterThanOrEqual(10);
          expect(plan.tasks[0].step).toBe(`support-${tier}`);
          expect(
            new Set(
              supported
                .slice(0, 5)
                .map((t) => t.targets.map((n) => n.midi).join(",")),
            ).size,
          ).toBe(5);
          expect(
            plan.tasks.every((t) =>
              t.targets.every(
                (n) => n.midi >= range.low && n.midi <= range.high,
              ),
            ),
          ).toBe(true);
        }
      }
    }
    const mastered = SKILL_STEPS.flatMap((s) =>
      ["A", "B", "C"].map((n) => attempt(s.id, n)),
    );
    expect(makeDailyPlan(range, mastered, true).tasks[0].step).toBe(
      "support-4",
    );
  });
  it("builds about ten minutes with a balanced starting mix and no headphones required by default", () => {
    for (let i = 0; i < 20; i++) {
      const p = makeDailyPlan(range, [], false, random);
      expect(Math.abs(planSeconds(p.tasks) - 600)).toBeLessThan(12);
      expect(new Set(p.tasks.map((t) => t.step))).toEqual(
        new Set(["match-1", "hold-1", "attack-1"]),
      );
      expect(new Set(p.tasks.map((t) => t.id)).size).toBe(p.tasks.length);
      expect(
        p.tasks.every((t) => !stepExercise(stepById(t.step)!).accompanied),
      ).toBe(true);
    }
  });
  it("prioritises different weaknesses for different histories without promoting failed trials", () => {
    const focus = (id: string) => {
      const h = ["match-1", "hold-1", "attack-1"].flatMap((s) =>
        Array.from({ length: 8 }, (_, i) =>
          attempt(s, String(i), s === id ? 40 : 95),
        ),
      );
      seed = 10;
      return makeDailyPlan(range, h, false, random).tasks;
    };
    const holds = focus("hold-1"),
      attacks = focus("attack-1");
    expect(holds.filter((t) => t.step === "hold-1").length).toBeGreaterThan(
      attacks.filter((t) => t.step === "hold-1").length,
    );
    expect(attacks.filter((t) => t.step === "attack-1").length).toBeGreaterThan(
      holds.filter((t) => t.step === "attack-1").length,
    );
  });
  it("does not interpret missing input as a weak singing skill", () => {
    const bad = Array.from({ length: 10 }, (_, i) => ({
      ...attempt("hold-1", String(i), 0),
      metrics: { ...attempt().metrics, score: 0, coverage: 0 },
    }));
    seed = 2;
    const empty = makeDailyPlan(range, [], false, random);
    seed = 2;
    const missing = makeDailyPlan(range, bad, false, random);
    expect(empty.tasks.map((t) => t.step)).toEqual(
      missing.tasks.map((t) => t.step),
    );
  });
  it("resumes only completed task identities; path plans contain five fresh tasks", () => {
    const plan = makeStepPlan(stepById("match-1")!, range, [], "path", random),
      a = attempt();
    a.practice!.curriculum!.session = plan.id;
    a.practice!.curriculum!.task = plan.tasks[0].id;
    expect(completedTasks(plan, [a]).size).toBe(1);
    expect(plan.tasks).toHaveLength(5);
    expect(completedTasks(plan, [attempt()]).size).toBe(0);
  });
});

it("daily cache survives reload, history growth and corruption without touching history", () => {
  const store = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => store.get(key) || null,
    setItem: (key: string, value: string) => store.set(key, value),
  });
  try {
    const first = dailyPlan(range, []);
    expect(dailyPlan(range, [attempt()])).toEqual(first);
    const key = [...store.keys()][0];
    const danish = structuredClone(first);
    danish.tasks[0].reason = "Find ind i stemmen.";
    store.set(key, JSON.stringify(danish));
    // Language changes must not regenerate targets or lose completion identity.
    expect(dailyPlan(range, [])).toEqual(first);
    const broken = { ...first, tasks: [null] };
    store.set(key, JSON.stringify(broken));
    store.set("klang.history.v1", "existing-history");
    const regenerated = dailyPlan(range, []);
    expect(regenerated.id).not.toBe(first.id);
    expect(regenerated.tasks.length).toBeGreaterThan(5);
    expect(store.get("klang.history.v1")).toBe("existing-history");
    expect(dailyPlan({ low: 60, high: 72 }, []).id).not.toBe(regenerated.id);
  } finally {
    vi.unstubAllGlobals();
  }
});

it("refreshes an untouched older daily plan but preserves an already started one", () => {
  const store = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => store.get(key) || null,
    setItem: (key: string, value: string) => store.set(key, value),
  });
  try {
    const old = { ...dailyPlan(range, [], true), version: 1 };
    const key = [...store.keys()][0];
    store.set(key, JSON.stringify(old));
    const refreshed = dailyPlan(range, [], true);
    expect(refreshed.version).toBe(PLAN_VERSION);
    expect(refreshed.id).not.toBe(old.id);
    store.set(key, JSON.stringify(old));
    const a = attempt(old.tasks[0].step);
    a.practice!.curriculum!.session = old.id;
    a.practice!.curriculum!.task = old.tasks[0].id;
    expect(dailyPlan(range, [a], true)).toEqual(old);
    expect(completedTasks(old, [a]).size).toBe(1);
  } finally {
    vi.unstubAllGlobals();
  }
});
