import {
  CHAPTERS,
  chapterUnlocked,
  CURRICULUM_VERSION,
  comparableAttempt,
  SKILL_STEPS,
  skillProgress,
  stepById,
  stepExercise,
  stepRound,
  stepRange,
  stepUnlocked,
} from "./curriculum";
import type { SkillStep } from "./curriculum";
import type { Target, VoiceRange } from "./exercises";
import type { Attempt } from "./storage";
import { sequenceName } from "./practice";
import { sessionTimeline } from "./session";

// Translate cached explanations without regenerating notes or changing progress IDs.
const legacyReasons: Record<string, string> = {
  "Find ind i stemmen med klaveret. Resultaterne tæller på stien.":
    "Warm up your voice with the piano. Results count on the path.",
  "Byg videre på dit klaverniveau med nye toner.":
    "Build on your piano level with new notes.",
  "Find ind i stemmen.": "Ease into your voice.",
  "Giv tonen ro.": "Give the note some calm.",
  "Øv en sikker start.": "Practise a confident start.",
  "Ekstra plads til det, der er sværest lige nu.":
    "Extra room for what feels hardest right now.",
  "Lær dine styrker at kende.": "Discover your strengths.",
  "Dit næste skridt på stien.": "Your next step along the path.",
  "Variation holder færdigheden frisk.": "Variety keeps the skill fresh.",
  "Variation mellem færdighederne.": "Variety across your skills.",
};
export const PLAN_VERSION = 3;
export const PRACTICE_MINUTES = [5, 10, 15, 20] as const;
export type PracticeMinutes = (typeof PRACTICE_MINUTES)[number];
export type PracticePurpose = "new" | "improve" | "review";
export const PURPOSE_LABELS: Record<PracticePurpose, string> = {
  new: "New lesson",
  improve: "Build on your progress",
  review: "Time for a refresher",
};
export function loadPracticePreferences(): {
  minutes: PracticeMinutes;
  noHeadphones: boolean;
} {
  try {
    const saved = JSON.parse(
      localStorage.getItem("pitch-story.practice-preferences.v1") || "null",
    );
    const old = localStorage.getItem("klang.daily-headphones");
    return {
      minutes: PRACTICE_MINUTES.includes(saved?.minutes) ? saved.minutes : 10,
      noHeadphones:
        typeof saved?.noHeadphones === "boolean"
          ? saved.noHeadphones
          : old === "false",
    };
  } catch {
    return { minutes: 10, noHeadphones: false };
  }
}
export function savePracticePreferences(
  value: ReturnType<typeof loadPracticePreferences>,
) {
  try {
    localStorage.setItem(
      "pitch-story.practice-preferences.v1",
      JSON.stringify(value),
    );
  } catch {
    /* Settings still apply this visit. */
  }
}
export type SessionTask = {
  id: string;
  step: string;
  targets: Target[];
  reason: string;
  restAfter: number;
  purpose?: PracticePurpose;
};
export type SessionPlan = {
  id: string;
  version: number;
  day: string;
  kind: "daily" | "path" | "free";
  range: VoiceRange;
  tasks: SessionTask[];
  minutes?: PracticeMinutes;
  headphones?: boolean;
  curriculumVersion?: number;
};
export const localDay = (date = new Date()) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
export const planCues = (tasks: SessionTask[]) =>
  tasks.map((t) => ({
    targets: t.targets,
    accompanied: stepExercise(stepById(t.step)!).accompanied,
    restAfter: t.restAfter,
  }));
export const planSeconds = (tasks: SessionTask[]) =>
  sessionTimeline(planCues(tasks)).at(-1)?.next || 0;
export function completedTasks(plan: SessionPlan, history: Attempt[]) {
  const taskIds = new Set(plan.tasks.map((t) => t.id));
  return new Set(
    history
      .filter(
        (a) =>
          a.practice?.curriculum?.session === plan.id &&
          taskIds.has(a.practice.curriculum.task),
      )
      .map((a) => a.practice!.curriculum!.task),
  );
}
function addBlock(
  plan: SessionPlan,
  step: SkillStep,
  history: Attempt[],
  reason: string,
  random: () => number,
  purpose?: PracticePurpose,
) {
  const recent = [
    ...history
      .filter((a) => a.exerciseId === step.exerciseId)
      .slice(-20)
      .map((a) => a.notes),
    ...plan.tasks
      .filter((t) => t.step === step.id)
      .map((t) => sequenceName(t.targets)),
  ];
  for (const [i, targets] of stepRound(
    step,
    plan.range,
    recent,
    random,
  ).entries()) {
    plan.tasks.push({
      id: `${plan.id}:${plan.tasks.length}`,
      step: step.id,
      targets,
      reason,
      purpose,
      restAfter: i === 4 ? 6 : 2,
    });
  }
}
function newPlan(
  kind: SessionPlan["kind"],
  range: VoiceRange,
  day = localDay(),
): SessionPlan {
  return {
    id: crypto.randomUUID(),
    version: PLAN_VERSION,
    curriculumVersion: CURRICULUM_VERSION,
    day,
    kind,
    range: { ...range },
    tasks: [],
  };
}
export function makeStepPlan(
  step: SkillStep,
  range: VoiceRange,
  history: Attempt[],
  kind: "path" | "free" = "path",
  random = Math.random,
) {
  const plan = newPlan(kind, range);
  addBlock(plan, step, history, step.description, random);
  return plan;
}
/** One playlist, one path. Approximate time shares adapt when a pool is empty.
 * Selection is bounded; generated targets and task identities are saved on start. */
export function makeDailyPlan(
  range: VoiceRange,
  history: Attempt[],
  headphones = false,
  random = Math.random,
  day = localDay(),
  minutes: PracticeMinutes = 10,
) {
  const plan = { ...newPlan("daily", range, day), minutes, headphones };
  const budget = minutes * 60;
  const eligible = SKILL_STEPS.filter(
    (s) =>
      (headphones || s.aids.piano === "none") &&
      stepUnlocked(s, history, range),
  );
  const progress = new Map(
    eligible.map((s) => [s.id, skillProgress(s, history, range)]),
  );
  const latestChapter = CHAPTERS.filter((c) =>
    chapterUnlocked(c.id, history, range),
  ).at(-1)!.id;
  const unfinished = eligible.filter((s) => !progress.get(s.id)!.passed);
  const newest = unfinished.filter((s) => s.chapter === latestChapter);
  const pools: Record<PracticePurpose, SkillStep[]> = {
    new: newest.length ? newest : unfinished,
    improve: eligible.filter((s) =>
      ["bronze", "silver"].includes(progress.get(s.id)!.medal),
    ),
    review: eligible.filter((s) => progress.get(s.id)!.passed),
  };
  const weights = { new: 0.4, improve: 0.4, review: 0.2 };
  const purposes = (Object.keys(pools) as PracticePurpose[]).filter(
    (p) => pools[p].length,
  );
  const totalWeight = purposes.reduce((n, p) => n + weights[p], 0);
  const spent = { new: 0, improve: 0, review: 0 };
  const uses = new Map<string, number>();
  const now = Date.parse(`${day}T12:00:00`);
  const strength = (s: SkillStep) => {
    const recent = history
      .filter(
        (a) => comparableAttempt(s, a, range) && a.metrics.coverage >= 0.6,
      )
      .slice(-10);
    if (recent.length < 3) return 0.5;
    const mean =
      recent.reduce((sum, a, i) => sum + a.metrics.score * (i + 1), 0) /
      ((recent.length * (recent.length + 1)) / 2);
    const goal =
      progress.get(s.id)!.medal === "silver"
        ? 95
        : progress.get(s.id)!.medal === "bronze"
          ? 90
          : 80;
    return Math.max(0, goal - mean) / goal;
  };
  while (planSeconds(plan.tasks) < budget) {
    const purpose = [...purposes].sort(
      (a, b) =>
        (budget * weights[b]) / totalWeight -
        spent[b] -
        ((budget * weights[a]) / totalWeight - spent[a]),
    )[0];
    const last = plan.tasks.at(-1),
      lastFamily = last && stepById(last.step)!.family;
    const pool = pools[purpose];
    const ranked = pool
      .map((s) => {
        const p = progress.get(s.id)!;
        const age = Math.max(
          0,
          (now - Date.parse(p.recent.at(-1)?.date || day)) / 86400000,
        );
        const interval = p.medal === "gold" ? 7 : p.medal === "silver" ? 3 : 1;
        const priority =
          purpose === "review"
            ? Math.min(3, age / interval)
            : purpose === "improve"
              ? strength(s) * 3
              : (s.optional ? 0 : 0.3) + strength(s);
        return {
          s,
          rank:
            priority -
            (uses.get(s.id) || 0) * 1.5 -
            (s.family === lastFamily ? 0.8 : 0) +
            random() * 0.15,
        };
      })
      .sort((a, b) => b.rank - a.rank);
    // Include a comfortable supported warmup when available, without requiring it
    // for the chapter gate. No-headphones plans never enter this branch.
    const warmup =
      !plan.tasks.length && headphones
        ? pool.find((s) => s.aids.piano !== "none")
        : undefined;
    const chosen = warmup || ranked[0].s;
    const before = plan.tasks.length,
      secondsBefore = planSeconds(plan.tasks);
    addBlock(plan, chosen, history, PURPOSE_LABELS[purpose], random, purpose);
    if (planSeconds(plan.tasks) >= budget) {
      while (
        plan.tasks.length > before + 1 &&
        Math.abs(planSeconds(plan.tasks.slice(0, -1)) - budget) <
          Math.abs(planSeconds(plan.tasks) - budget)
      )
        plan.tasks.pop();
    }
    spent[purpose] += planSeconds(plan.tasks) - secondsBefore;
    uses.set(chosen.id, (uses.get(chosen.id) || 0) + 1);
    if (planSeconds(plan.tasks) >= budget - 10) break;
  }
  return plan;
}
function validPlan(
  value: unknown,
  range: VoiceRange,
  day: string,
): value is SessionPlan {
  if (!value || typeof value !== "object") return false;
  const p = value as SessionPlan;
  return (
    typeof p.id === "string" &&
    p.kind === "daily" &&
    [1, 2, PLAN_VERSION].includes(p.version) &&
    p.day === day &&
    p.range?.low === range.low &&
    p.range.high === range.high &&
    Array.isArray(p.tasks) &&
    p.tasks.length > 0 &&
    p.tasks.length < 250 &&
    new Set(p.tasks.map((t) => t.id)).size === p.tasks.length &&
    p.tasks.every((t) => {
      const step = t && stepById(t.step);
      if (
        !step ||
        typeof t.id !== "string" ||
        typeof t.reason !== "string" ||
        ![2, 6].includes(t.restAfter) ||
        !Array.isArray(t.targets)
      )
        return false;
      const ex = stepExercise(step),
        bounds = stepRange(step, range);
      return (
        t.targets.length === ex.offsets.length &&
        t.targets.every(
          (n, i) =>
            Number.isInteger(n.midi) &&
            n.midi >= bounds.low &&
            n.midi <= bounds.high &&
            n.duration === ex.seconds &&
            Math.abs(n.start - i * ex.seconds) < 1e-8,
        )
      );
    })
  );
}
export function dailyPlan(
  range: VoiceRange,
  history: Attempt[],
  headphones = false,
  minutes: PracticeMinutes = 10,
  fresh = false,
) {
  const day = localDay();
  const key = `pitch-story.daily.v3.${range.low}-${range.high}.${headphones}.${minutes}`;
  try {
    const saved = JSON.parse(localStorage.getItem(key) || "null");
    if (
      !fresh &&
      validPlan(saved, range, day) &&
      saved.minutes === minutes &&
      saved.headphones === headphones &&
      saved.curriculumVersion === CURRICULUM_VERSION &&
      saved.tasks.every((t) =>
        stepUnlocked(stepById(t.step)!, history, range),
      ) &&
      (headphones ||
        saved.tasks.every((t) => !stepExercise(stepById(t.step)!).accompanied))
    )
      return saved;
    // Preserve a started ten-minute V1/V2 session, including its task identities.
    // Completed old plans no longer occupy today's start button indefinitely.
    const old = JSON.parse(
      localStorage.getItem(
        `klang.daily.v1.${range.low}-${range.high}.${headphones}`,
      ) || "null",
    );
    if (
      !fresh &&
      minutes === 10 &&
      validPlan(old, range, day) &&
      old.version < PLAN_VERSION &&
      completedTasks(old, history).size > 0 &&
      completedTasks(old, history).size < old.tasks.length &&
      (headphones ||
        old.tasks.every((t) => !stepExercise(stepById(t.step)!).accompanied))
    ) {
      return {
        ...old,
        tasks: old.tasks.map((t) => ({
          ...t,
          reason: legacyReasons[t.reason] || t.reason,
        })),
      };
    }
  } catch {
    /* Invalid cache may be regenerated; history is separate. */
  }
  const plan = makeDailyPlan(
    range,
    history,
    headphones,
    Math.random,
    day,
    minutes,
  );
  try {
    localStorage.setItem(key, JSON.stringify(plan));
  } catch {
    /* History save reports blocked storage before progressing. */
  }
  return plan;
}
