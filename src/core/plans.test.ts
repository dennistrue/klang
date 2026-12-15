import { sessionTimeline } from "./session";
import { describe, it, expect, vi } from "vitest";
import {
  type SessionPlan,
  makeDailyPlan,
  makeStepPlan,
  dailyPlan,
  planSeconds,
  planCues,
  completedTasks,
  PRACTICE_MINUTES,
  loadPracticePreferences,
} from "./plans";
import {
  SKILL_STEPS,
  stepById,
  pathProgress,
  stepExercise,
} from "./curriculum";
import { attempt, range, passedThrough, seeded } from "./learning.test-helper";
function withStorage(run: (store: Map<string, string>) => void) {
  const store = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => store.set(k, v),
  });
  try {
    run(store);
  } finally {
    vi.unstubAllGlobals();
  }
}
describe("automatic practice from the path", () => {
  it("respects all duration budgets, chapter gates, ranges and headphone choices", () => {
    for (const minutes of PRACTICE_MINUTES)
      for (const headphones of [true, false])
        for (const h of [[], passedThrough(0), passedThrough(2, 95)]) {
          const p = makeDailyPlan(
            range,
            h,
            headphones,
            seeded(),
            "2026-12-08",
            minutes,
          );
          expect(Math.abs(planSeconds(p.tasks) - minutes * 60)).toBeLessThan(
            12,
          );
          expect(new Set(p.tasks.map((t) => t.id)).size).toBe(p.tasks.length);
          const open = pathProgress(h, range)
            .steps.filter((x) => x.open)
            .map((x) => x.step.id);
          for (const t of p.tasks) {
            const s = stepById(t.step)!;
            expect(open).toContain(s.id);
            if (!headphones) expect(stepExercise(s).accompanied).toBe(false);
            for (const n of t.targets) {
              expect(n.midi).toBeGreaterThanOrEqual(range.low);
              expect(n.midi).toBeLessThanOrEqual(range.high);
            }
          }
          expect(
            new Set(p.tasks.map((t) => stepById(t.step)!.family)).size,
          ).toBeGreaterThan(1);
        }
  });
  it("starts with a supported match or a solo match, even after unsuccessful attempts", () => {
    for (let i = 0; i < 12; i++)
      for (const headphones of [true, false]) {
        const warmup = makeDailyPlan(
          range,
          [attempt("match-1", "C4", 5)],
          headphones,
          seeded(i),
          "2026-12-10",
          5,
        );
        expect(
          warmup.tasks
            .slice(0, 5)
            .every((t) => t.step === (headphones ? "support-1" : "match-1")),
        ).toBe(true);
        expect(
          Math.abs(warmup.tasks[0].targets[0].midi - 61),
        ).toBeLessThanOrEqual(1);
      }
  });
  it("refreshes an unopened day after path progress, keeping one already underway", () =>
    withStorage(() => {
      const initial = dailyPlan(range, [], false);
      const winner = attempt("match-1", "C4", 84);
      const updated = dailyPlan(range, [winner], false);
      expect(updated.id).not.toBe(initial.id);
      expect(updated.tasks.some((t) => t.step === "interval-1")).toBe(true);
      const first = attempt(updated.tasks[0].step);
      first.practice!.curriculum!.session = updated.id;
      first.practice!.curriculum!.task = updated.tasks[0].id;
      expect(dailyPlan(range, [...passedThrough(1), first], false)).toEqual(
        updated,
      );
    }));
  it("includes piano with headphones and replaces it with equally long practice without them", () => {
    const yes = makeDailyPlan(range, [], true, seeded()),
      no = makeDailyPlan(range, [], false, seeded());
    expect(
      yes.tasks.some((t) => stepExercise(stepById(t.step)!).accompanied),
    ).toBe(true);
    expect(
      no.tasks.some((t) => stepExercise(stepById(t.step)!).accompanied),
    ).toBe(false);
    expect(
      Math.abs(planSeconds(yes.tasks) - planSeconds(no.tasks)),
    ).toBeLessThan(20);
  });
  it("mixes new unlocked material, bronze/silver improvement and older gold review", () => {
    const h = passedThrough(0, 95);
    h.push(
      ...["C4", "D4", "E4", "F4", "G4"].map((n) => attempt("match-2", n, 80)),
    );
    const p = makeDailyPlan(range, h, false, seeded(), "2026-12-08", 20);
    expect(new Set(p.tasks.map((t) => t.purpose))).toEqual(
      new Set(["new", "improve", "review"]),
    );
    expect(
      p.tasks
        .filter((t) => t.purpose === "new")
        .every((t) => stepById(t.step)!.chapter === 1),
    ).toBe(true);
    expect(
      p.tasks.some((t) => t.purpose === "improve" && t.step === "match-2"),
    ).toBe(true);
    expect(
      p.tasks.some(
        (t) => t.purpose === "review" && stepById(t.step)!.chapter === 0,
      ),
    ).toBe(true);
    const time = { new: 0, improve: 0, review: 0 };
    p.tasks.forEach((t) => {
      time[t.purpose!] +=
        t.targets.reduce((n, x) => n + x.duration, 0) * 2 + 1.5 + t.restAfter;
    });
    const total = Object.values(time).reduce((a, b) => a + b, 0);
    expect(time.new / total).toBeGreaterThan(0.3);
    expect(time.new / total).toBeLessThan(0.5);
    expect(time.improve / total).toBeGreaterThan(0.3);
    expect(time.improve / total).toBeLessThan(0.5);
    expect(time.review / total).toBeGreaterThan(0.1);
    expect(time.review / total).toBeLessThan(0.3);
  });
  it("handles an all-gold path and missing reliable input without looping", () => {
    const gold = SKILL_STEPS.flatMap((s) =>
      Array.from({ length: 5 }, (_, i) => attempt(s.id, String(i), 95)),
    );
    const p = makeDailyPlan(range, gold, true, () => 0);
    expect(p.tasks.every((t) => t.purpose === "review")).toBe(true);
    const missing = Array.from({ length: 10 }, (_, i) => {
      const a = attempt("hold-1", String(i), 0);
      a.metrics.coverage = 0;
      return a;
    });
    expect(
      makeDailyPlan(range, missing, false, seeded()).tasks.map((t) => t.step),
    ).toEqual(
      makeDailyPlan(range, [], false, seeded()).tasks.map((t) => t.step),
    );
  });
  it("resumes identical tasks after history grows and separates duration/headphone choices", () =>
    withStorage(() => {
      const first = dailyPlan(range, [], true, 10),
        a = attempt(first.tasks[0].step);
      a.practice!.curriculum!.session = first.id;
      a.practice!.curriculum!.task = first.tasks[0].id;
      expect(dailyPlan(range, [a], true, 10)).toEqual(first);
      expect(completedTasks(first, [a]).size).toBe(1);
      expect(dailyPlan(range, [], false, 10).id).not.toBe(first.id);
      expect(dailyPlan(range, [], true, 5).id).not.toBe(first.id);
      expect(dailyPlan(range, [], true, 10, true).id).not.toBe(first.id);
    }));
  it("rejects malformed or out-of-range caches and never overwrites history", () =>
    withStorage((store) => {
      const first = dailyPlan(range, []),
        key = [...store.keys()][0];
      store.set(key, JSON.stringify({ ...first, tasks: [null] }));
      store.set("klang.history.v1", "kept");
      expect(dailyPlan(range, []).id).not.toBe(first.id);
      expect(store.get("klang.history.v1")).toBe("kept");
      const next = dailyPlan(range, []);
      next.tasks[0].targets[0].midi = 90;
      store.set(key, JSON.stringify(next));
      expect(dailyPlan(range, []).id).not.toBe(next.id);
    }));
  it("preserves a started legacy daily plan but does not restore completed old sessions", () =>
    withStorage((store) => {
      const old: SessionPlan = makeDailyPlan(range, [], true, seeded());
      old.tasks = old.tasks.filter((t) => !t.game);
      old.version = 2;
      delete old.curriculumVersion;
      delete old.minutes;
      delete old.headphones;
      store.set(`klang.daily.v1.55-67.true`, JSON.stringify(old));
      const history = old.tasks.map((t) => {
        const a = attempt(t.step);
        a.practice!.curriculum!.session = old.id;
        a.practice!.curriculum!.task = t.id;
        return a;
      });
      expect(dailyPlan(range, history.slice(0, 1), true).id).toBe(old.id);
      expect(dailyPlan(range, history, true).id).not.toBe(old.id);
    }));
  it("drops an advanced cached plan after history is reset", () =>
    withStorage(() => {
      const advanced = dailyPlan(range, passedThrough(1), false);
      expect(advanced.tasks.some((t) => stepById(t.step)!.chapter === 2)).toBe(
        true,
      );
      const reset = dailyPlan(range, [], false);
      expect(reset.id).not.toBe(advanced.id);
      expect(reset.tasks.every((t) => stepById(t.step)!.chapter === 0)).toBe(
        true,
      );
    }));
  it("preserves a partially completed pre-game V3 plan with its original protocol and task IDs", () =>
    withStorage((store) => {
      const old = makeStepPlan(
        stepById("match-1")!,
        range,
        [],
        "path",
        seeded(),
      );
      old.kind = "daily";
      old.version = 3;
      old.curriculumVersion = 2;
      old.minutes = 5;
      old.headphones = false;
      const a = attempt("match-1");
      a.practice!.curriculum!.version = 2;
      a.practice!.curriculum!.session = old.id;
      a.practice!.curriculum!.task = old.tasks[0].id;
      store.set("pitch-story.daily.v3.55-67.false.5", JSON.stringify(old));
      expect(dailyPlan(range, [a], false, 5)).toEqual(old);
      expect(dailyPlan(range, [a], true, 5).id).not.toBe(old.id);
    }));
  it("uses five randomized trials for a chosen node and validates preferences", () =>
    withStorage((store) => {
      expect(
        makeStepPlan(stepById("self-match-1")!, range, [], "path", seeded())
          .tasks,
      ).toHaveLength(5);
      expect(loadPracticePreferences()).toEqual({
        minutes: 10,
        noHeadphones: false,
      });
      store.set(
        "pitch-story.practice-preferences.v1",
        JSON.stringify({ minutes: 999, noHeadphones: true }),
      );
      expect(loadPracticePreferences()).toEqual({
        minutes: 10,
        noHeadphones: true,
      });
    }));
});

it("uses a three-second block pause, including when resuming an old six-second plan", () => {
  const tasks = makeStepPlan(stepById("match-1")!, range, []).tasks.slice(0, 2);
  tasks[0].restAfter = 6;
  const timeline = sessionTimeline(planCues(tasks));
  expect(timeline[1].reference - timeline[0].end).toBe(3);
});

it("skips retired games in a cached Daily Practice and preserves remaining task IDs and credit", () => {
  withStorage((store) => {
    const existing = makeStepPlan(stepById("match-1")!, range, []);
    const completed = attempt("match-1");
    completed.practice!.curriculum!.session = existing.id;
    completed.practice!.curriculum!.task = existing.tasks[0].id;
    const retired = {
      ...existing.tasks[0],
      id: "retired-task",
      step: "detective-1",
    };
    store.set(
      "pitch-story.daily.v4.55-67.true.10",
      JSON.stringify({
        ...existing,
        kind: "daily",
        minutes: 10,
        headphones: true,
        tasks: [
          existing.tasks[0],
          retired,
          { ...retired, id: "archived-shift", step: "transpose-3" },
          ...existing.tasks.slice(1),
        ],
      }),
    );
    const resumed = dailyPlan(range, [completed], true);
    expect(resumed.id).toBe(existing.id);
    expect(resumed.tasks).toEqual(existing.tasks);
    expect([...completedTasks(resumed, [completed])]).toEqual([
      existing.tasks[0].id,
    ]);
  });
});

it("replaces pre-upgrade mixes only when they were never started", () => {
  withStorage((store) => {
    const old: SessionPlan = makeDailyPlan(range, [], false, seeded());
    delete old.focusStep;
    const key = "pitch-story.daily.v4.55-67.false.10";
    store.set(key, JSON.stringify(old));
    const replacement = dailyPlan(range, [], false);
    expect(replacement.id).not.toBe(old.id);
    expect(replacement.focusStep).toBe("match-1");
    expect(replacement.tasks[0].step).toBe("match-1");
    store.set(key, JSON.stringify(old));
    const a = attempt(old.tasks[0].step);
    a.practice!.curriculum!.session = old.id;
    a.practice!.curriculum!.task = old.tasks[0].id;
    expect(dailyPlan(range, [a], false)).toEqual(old);
  });
});
