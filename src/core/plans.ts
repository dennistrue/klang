import {
  currentStep,
  SKILL_STEPS,
  skillProgress,
  stepById,
  stepExercise,
  stepRound,
  stepUnlocked,
} from "./curriculum";
import type { SkillStep } from "./curriculum";
import type { Target, VoiceRange } from "./exercises";
import type { Attempt } from "./storage";
import { sequenceName } from "./practice";
import { SCORING_VERSION } from "./scoring";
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
export const PLAN_VERSION = 2;
export type SessionTask = {
  id: string;
  step: string;
  targets: Target[];
  reason: string;
  restAfter: number;
};
export type SessionPlan = {
  id: string;
  version: number;
  day: string;
  kind: "daily" | "path" | "free";
  range: VoiceRange;
  tasks: SessionTask[];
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
/** Local, explainable practice selection. Recent reliable trials determine focus;
 * one failed microphone reading cannot label a skill weak. Notes stay random. */
export function makeDailyPlan(
  range: VoiceRange,
  history: Attempt[],
  headphones = false,
  random = Math.random,
  day = localDay(),
) {
  const plan = newPlan("daily", range, day);
  const current = currentStep(history, range, headphones);
  const eligible = SKILL_STEPS.filter(
    (s) =>
      (!s.optional || headphones) &&
      (skillProgress(s, history, range).passed ||
        s.id === current.id ||
        ["match-1", "hold-1", "attack-1"].includes(s.id) ||
        (headphones &&
          s.optional &&
          (s.id === "support-1" || stepUnlocked(s, history, range)))),
  );
  const recentFor = (s: SkillStep) =>
    history
      .filter(
        (a) =>
          a.version === SCORING_VERSION &&
          a.exerciseId === s.exerciseId &&
          a.practice?.range.low === range.low &&
          a.practice.range.high === range.high &&
          a.metrics.coverage >= 0.6 &&
          (!a.practice.curriculum || a.practice.curriculum.step === s.id),
      )
      .slice(-10);
  const strength = (s: SkillStep) => {
    const recent = recentFor(s);
    if (recent.length < 3) return 65;
    // Include each exercise's relevant raw skill as well as total score.
    return (
      recent.reduce(
        (sum, a) =>
          sum +
          (a.metrics.score +
            (s.family === "hold"
              ? a.metrics.stability
              : s.family === "attack"
                ? a.metrics.onset
                : a.metrics.accuracy)) /
            2,
        0,
      ) / recent.length
    );
  };
  const weakest = [...eligible].sort((a, b) => strength(a) - strength(b))[0];
  const supported = eligible.filter((s) => s.family === "support");
  const nextSupported =
    supported.find((s) => !skillProgress(s, history, range).passed) ||
    supported.at(-1);
  const introduction = headphones ? 4 : 3;
  // Begin with a balanced introduction; later blocks rotate focus, review and challenge.
  let block = 0;
  while (planSeconds(plan.tasks) < 600) {
    let chosen: SkillStep, reason: string;
    const guidedBlock = headphones && (block === 0 || block === 4);
    if (guidedBlock) {
      chosen = nextSupported!;
      reason =
        block === 0
          ? "Warm up your voice with the piano. Results count on the path."
          : "Build on your piano level with new notes.";
    } else if (block < introduction) {
      const family = ["match", "hold", "attack"][block - (headphones ? 1 : 0)];
      chosen = eligible.filter((s) => s.family === family).at(-1)!;
      reason =
        family === "match"
          ? "Ease into your voice."
          : family === "hold"
            ? "Give the note some calm."
            : "Practise a confident start.";
    } else if (block % 4 === 3 || block % 4 === 1) {
      chosen = weakest;
      reason =
        recentFor(chosen).length >= 3
          ? "Extra room for what feels hardest right now."
          : "Discover your strengths.";
    } else if (block % 4 === 2) {
      chosen = current;
      reason = "Your next step along the path.";
    } else {
      const pool = eligible.filter((s) => s.id !== plan.tasks.at(-1)?.step);
      chosen = pool[Math.floor(random() * pool.length)] || current;
      reason = "Variety keeps the skill fresh.";
    }
    // Break up repeated blocks while keeping the selected focus in the mix.
    if (
      chosen.id === plan.tasks.at(-1)?.step &&
      !guidedBlock &&
      !(block >= introduction && (block % 4 === 3 || block % 4 === 1))
    ) {
      chosen = eligible.find((s) => s.family !== chosen.family) || chosen;
      reason = "Variety across your skills.";
    }
    const before = plan.tasks.length;
    addBlock(plan, chosen, history, reason, random);
    block++;
    if (planSeconds(plan.tasks) >= 600) {
      while (
        plan.tasks.length > before + 1 &&
        Math.abs(planSeconds(plan.tasks.slice(0, -1)) - 600) <
          Math.abs(planSeconds(plan.tasks) - 600)
      )
        plan.tasks.pop();
      break;
    }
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
    [1, PLAN_VERSION].includes(p.version) &&
    p.day === day &&
    p.range?.low === range.low &&
    p.range.high === range.high &&
    Array.isArray(p.tasks) &&
    p.tasks.length > 0 &&
    p.tasks.length < 150 &&
    new Set(p.tasks.map((t) => t.id)).size === p.tasks.length &&
    p.tasks.every((t) => {
      const step = stepById(t.step);
      if (
        !step ||
        typeof t.id !== "string" ||
        typeof t.reason !== "string" ||
        ![2, 6].includes(t.restAfter) ||
        !Array.isArray(t.targets)
      )
        return false;
      const ex = stepExercise(step);
      return (
        t.targets.length === ex.offsets.length &&
        t.targets.every(
          (n, i) =>
            Number.isInteger(n.midi) &&
            n.midi >= range.low &&
            n.midi <= range.high &&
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
) {
  const day = localDay(),
    key = `klang.daily.v1.${range.low}-${range.high}.${headphones}`;
  try {
    const saved = JSON.parse(localStorage.getItem(key) || "null");
    if (
      validPlan(saved, range, day) &&
      (saved.version === PLAN_VERSION ||
        completedTasks(saved, history).size > 0)
    )
      return {
        ...saved,
        tasks: saved.tasks.map((task) => ({
          ...task,
          reason: legacyReasons[task.reason] || task.reason,
        })),
      };
  } catch {
    /* Invalid cache may be regenerated; history is separate. */
  }
  const plan = makeDailyPlan(range, history, headphones, Math.random, day);
  try {
    localStorage.setItem(key, JSON.stringify(plan));
  } catch {
    /* History save will report blocked storage before progressing. */
  }
  return plan;
}
