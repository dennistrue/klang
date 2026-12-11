import { exerciseFitsRange } from "./exercises";
import { EXERCISES } from "./exercises";
import type { Exercise, Target, VoiceRange } from "./exercises";
import { makePracticeRound, sequenceName, GENERATOR_VERSION } from "./practice";
import { SCORING_VERSION } from "./scoring";
import type { Metrics } from "./scoring";
import type { Attempt } from "./storage";
import { GAME_INFO, GAME_LEVELS, gameExercise, makeGameRound } from "./games";
import type { GameId } from "./games";
export const CURRICULUM_VERSION = 3;
export type SkillFamily = "match" | "hold" | "attack" | "interval" | "melody";
export type LessonAids = {
  piano: "none" | "throughout";
  visual: "full" | "after";
  selfCheck: boolean;
};
export type SkillStep = {
  id: string;
  family: SkillFamily;
  tier: number;
  exerciseId: string;
  title: string;
  description: string;
  seconds?: number;
  central?: boolean;
  optional?: boolean;
  chapter: number;
  aids: LessonAids;
  format?: GameId;
};
const step = (
  family: SkillFamily | "support",
  tier: number,
  exerciseId: string,
  title: string,
  description: string,
  extra: Partial<SkillStep> = {},
): SkillStep => ({
  id: `${family}-${tier}`,
  family:
    family === "support"
      ? exerciseId === "guided-hold"
        ? "match"
        : exerciseId === "guided-small"
          ? "interval"
          : "melody"
      : family,
  chapter: 0,
  aids: {
    piano: family === "support" ? "throughout" : "none",
    visual: "full",
    selfCheck: false,
  },
  tier,
  exerciseId,
  title,
  description,
  ...extra,
});
const originalSteps: SkillStep[] = [
  step(
    "support",
    1,
    "guided-hold",
    "Match pitch",
    "Settle into one note with accompaniment.",
    { optional: true, central: true },
  ),
  step(
    "match",
    1,
    "match",
    "Match pitch",
    "Single notes in a comfortable area near the middle of your range.",
    { central: true },
  ),
  step(
    "hold",
    1,
    "hold",
    "Hold steady",
    "Hold the note steadily for three seconds.",
    {
      seconds: 3,
      central: true,
    },
  ),
  step(
    "attack",
    1,
    "attack",
    "Start on pitch",
    "Find the pitch from your very first sound.",
    {
      central: true,
    },
  ),
  step(
    "support",
    2,
    "guided-small",
    "Intervals",
    "Follow two notes with accompaniment.",
    { optional: true },
  ),
  step(
    "interval",
    1,
    "small",
    "Intervals",
    "Small steps of 1–3 semitones, both up and down.",
  ),
  step(
    "match",
    2,
    "match",
    "Match pitch",
    "More possible notes across your whole selected range.",
  ),
  step(
    "hold",
    2,
    "hold",
    "Hold steady",
    "Hold the note for five seconds with less variation.",
  ),
  step(
    "support",
    3,
    "guided-three",
    "Melodies",
    "Follow three notes with accompaniment.",
    { optional: true },
  ),
  step(
    "interval",
    2,
    "large",
    "Intervals",
    "Larger leaps of 4–7 semitones in both directions.",
  ),
  step(
    "melody",
    1,
    "three",
    "Melodies",
    "Repeat three notes moving in different directions.",
  ),
  step(
    "attack",
    2,
    "attack",
    "Start on pitch",
    "Confident onsets on new notes across your whole range.",
  ),
  step(
    "match",
    3,
    "match",
    "Match pitch",
    "Notes across your whole range with at most 15 cents of deviation.",
  ),
  step(
    "hold",
    3,
    "hold",
    "Hold steady",
    "Hold for seven seconds with even less variation.",
    { seconds: 7 },
  ),
  step("interval", 3, "large", "Intervals", "Larger leaps at a faster pace.", {
    seconds: 1.2,
  }),
  step(
    "support",
    4,
    "guided-melody",
    "Melodies",
    "Follow whole melodies with accompaniment.",
    { optional: true },
  ),
  step(
    "melody",
    2,
    "melody",
    "Melodies",
    "Repeat five notes with more changes in direction.",
  ),
  step(
    "melody",
    3,
    "melody",
    "Melodies",
    "Five notes at a faster pace and with greater accuracy.",
    { seconds: 0.8 },
  ),
];
const OLD_CHAPTERS = [
  { id: 0, title: "First notes", subtitle: "Get to know your voice." },
  {
    id: 1,
    title: "Notes in motion",
    subtitle: "Find your way from note to note.",
  },
  {
    id: 2,
    title: "Your own melody",
    subtitle: "More confidence. Bigger leaps.",
  },
];
// Stable IDs preserve equivalent old results. Aids are lesson properties, never
// a separate skill family. Self Check reuses the same note generators and scoring.
export const LEGACY_STEPS: SkillStep[] = OLD_CHAPTERS.flatMap((chapter) => {
  const steps = originalSteps
    .slice(chapter.id * 6, chapter.id * 6 + 6)
    .map((s) => ({ ...s, chapter: chapter.id }));
  const baseId = ["match-1", "interval-1", "melody-2"][chapter.id];
  const base = originalSteps.find((s) => s.id === baseId)!;
  return [
    ...steps,
    {
      ...base,
      id: `self-${base.id}`,
      chapter: chapter.id,
      optional: true,
      description: `${base.description} Sing without a pitch guide. Review your measurements after singing.`,
      aids: { piano: "none", visual: "after", selfCheck: true } as LessonAids,
    },
  ];
});
export const CHAPTERS = [
  {
    id: 0,
    title: "Find & notice",
    subtitle: "A little control. A little curiosity.",
  },
  { id: 1, title: "Move & imagine", subtitle: "Hear what comes next." },
  { id: 2, title: "Control & remember", subtitle: "Let your voice explore." },
  {
    id: 3,
    title: "Sing independently",
    subtitle: "Trust the music in your mind.",
  },
  { id: 4, title: "Stay on pitch", subtitle: "More precision. Less help." },
  { id: 5, title: "Put it together", subtitle: "Make every note your own." },
];
const gameStep = (format: GameId, tier: number): SkillStep => ({
  id: `${format}-${tier}`,
  format,
  family: GAME_INFO[format].family,
  tier,
  exerciseId: `game-${format}`,
  title: GAME_INFO[format].title,
  description: GAME_LEVELS[format][tier - 1],
  central:
    tier === 1 && ["memory", "ground", "glide", "detective"].includes(format),
  optional: format === "ground" || format === "harmony",
  chapter: 0,
  aids: {
    piano: format === "ground" || format === "harmony" ? "throughout" : "none",
    visual:
      ["glide", "ground", "harmony"].includes(format) && tier === 1
        ? "full"
        : "after",
    selfCheck: false,
  },
});
const ordered = [
  [
    "support-1",
    "match-1",
    "glide-1",
    "hold-1",
    "detective-1",
    "attack-1",
    "memory-1",
  ],
  [
    "support-2",
    "interval-1",
    "missing-1",
    "ground-1",
    "transpose-1",
    "harmony-1",
    "self-match-1",
  ],
  [
    "match-2",
    "detective-2",
    "hold-2",
    "glide-2",
    "support-3",
    "interval-2",
    "memory-2",
  ],
  [
    "melody-1",
    "missing-2",
    "attack-2",
    "ground-2",
    "transpose-2",
    "harmony-2",
    "self-interval-1",
  ],
  [
    "match-3",
    "detective-3",
    "hold-3",
    "glide-3",
    "interval-3",
    "support-4",
    "memory-3",
  ],
  [
    "melody-2",
    "missing-3",
    "ground-3",
    "transpose-3",
    "harmony-3",
    "melody-3",
    "self-melody-2",
  ],
];
const ALL_STEPS: SkillStep[] = ordered.flatMap((ids, chapter) =>
  ids.map((id) => {
    const old = LEGACY_STEPS.find((s) => s.id === id);
    const [format, level] = id.split("-");
    return { ...(old ?? gameStep(format as GameId, Number(level))), chapter };
  }),
);
const retiredFormats = new Set<GameId>(["detective", "glide", "memory"]);
export const SKILL_STEPS = ALL_STEPS.filter(
  (s) => !s.format || !retiredFormats.has(s.format),
);
const retiredIds = new Set(
  ALL_STEPS.filter((s) => s.format && retiredFormats.has(s.format)).map(
    (s) => s.id,
  ),
);
export const retiredStep = (id: string) => retiredIds.has(id);
export const historicalStepById = (id: string) =>
  ALL_STEPS.find((s) => s.id === id);
export const lessonLabel = (s: SkillStep) =>
  `${s.title} · level ${s.tier}${s.aids.piano !== "none" ? " · With support" : ""}${s.aids.selfCheck ? " · By ear" : ""}`;
export const lessonProtocol = (s: SkillStep) =>
  `lesson1:${s.id}:${s.tier}:${stepExercise(s).seconds}:${!!s.central}:${s.aids.piano}:${s.aids.visual}:${s.aids.selfCheck}:g${GENERATOR_VERSION}:s${SCORING_VERSION}${s.format ? `:game1:${s.format}` : ""}`;
export function stepById(id: string) {
  return SKILL_STEPS.find((s) => s.id === id);
}
export function stepExercise(s: SkillStep): Exercise {
  if (s.format) return gameExercise(s.format, s.tier);
  const base = EXERCISES.find((e) => e.id === s.exerciseId)!;
  return {
    ...base,
    seconds: s.seconds ?? base.seconds,
    accompanied: s.aids.piano !== "none",
  };
}
export function stepFitsRange(s: SkillStep, range: VoiceRange) {
  return s.format
    ? range.high - range.low >= 7
    : exerciseFitsRange(stepExercise(s), range);
}
export function stepRange(s: SkillStep, range: VoiceRange): VoiceRange {
  if (!s.central || range.high - range.low <= 7) return range;
  const low = Math.floor((range.low + range.high - 7) / 2);
  return { low, high: low + 7 };
}
export function stepRound(
  s: SkillStep,
  range: VoiceRange,
  recent: string[] = [],
  random = Math.random,
): Target[][] {
  if (s.format)
    return makeGameRound(
      s.format,
      s.tier,
      stepRange(s, range),
      recent,
      random,
    ).map((t) => t.targets);
  return makePracticeRound(
    stepExercise(s),
    stepRange(s, range),
    recent,
    random,
  );
}
export type Medal = "none" | "bronze" | "silver" | "gold";
export const MEDALS = {
  bronze: { score: 80, required: 3 },
  silver: { score: 90, required: 4 },
  gold: { score: 95, required: 5 },
} as const;
export function qualifiesForStep(
  s: SkillStep,
  m: Metrics,
  medal: Exclude<Medal, "none"> = "bronze",
  legacy = false,
) {
  const accuracy = s.tier >= 3 ? 15 : s.tier === 2 ? 25 : 35;
  return (
    m.score >= MEDALS[medal].score &&
    m.coverage >= (medal === "bronze" ? 0.9 : 0.95) &&
    m.accuracyCents !== null &&
    m.accuracyCents <= accuracy &&
    (s.family !== "hold" ||
      (m.stabilityCents !== null &&
        m.stabilityCents <= [30, 20, 15][Math.min(2, s.tier - 1)])) &&
    (legacy ||
      s.family !== "attack" ||
      (m.onsetCents !== null && m.onsetCents <= accuracy))
  );
}
export function stepRequirement(
  s: SkillStep,
  medal: Exclude<Medal, "none"> = "bronze",
) {
  const cents = s.tier >= 3 ? 15 : s.tier === 2 ? 25 : 35;
  const rule = MEDALS[medal];
  return `${rule.required} of your latest 5 different sequences at ${rule.score}+ points. At least ${medal === "bronze" ? 90 : 95}% pitch coverage and at most ${cents} cents of deviation${s.family === "hold" ? `, with at most ${[30, 20, 15][Math.min(2, s.tier - 1)]} cents of variation` : s.family === "attack" ? `, including the first sound` : ""}.`;
}
/** V1 results migrate only for equivalent existing lessons with full visual help.
 * They can retain bronze, but never invent silver/gold in the new protocol. */
export function comparableAttempt(s: SkillStep, a: Attempt, range: VoiceRange) {
  const p = a.practice,
    c = p?.curriculum;
  if (
    !p ||
    !c ||
    c.step !== s.id ||
    c.tier !== s.tier ||
    p.generator !== GENERATOR_VERSION ||
    a.version !== SCORING_VERSION ||
    p.range.low !== range.low ||
    p.range.high !== range.high ||
    a.exerciseId !== s.exerciseId ||
    (a.visualFeedback === "after") !== (s.aids.visual === "after")
  )
    return false;
  if (c.version === 1)
    return originalSteps.some((old) => old.id === s.id) && !a.visualFeedback;
  return (
    (c.version === CURRICULUM_VERSION || (!s.format && c.version === 2)) &&
    c.protocol === lessonProtocol(s) &&
    c.aids?.piano === s.aids.piano &&
    c.aids.visual === s.aids.visual &&
    c.aids.selfCheck === s.aids.selfCheck &&
    (!s.format || (a.game?.format === s.format && a.game.version === 1))
  );
}
export function skillProgress(
  s: SkillStep,
  history: Attempt[],
  range: VoiceRange,
) {
  // Earned medals survive a range change, but evidence from different ranges
  // never combines to earn one. Recent metrics stay in the current range.
  const groups = new Map<string, { recent: Attempt[]; medal: Medal }>();
  const rangeKey = (r: VoiceRange) => `${r.low}:${r.high}`;
  const seen = new Set<string>();
  const all = history
    .filter((a) => a.practice && comparableAttempt(s, a, a.practice.range))
    .sort((a, b) => Date.parse(a.date) - Date.parse(b.date));
  for (const a of all) {
    const c = a.practice!.curriculum!;
    const identity = `${c.session}:${c.task}`;
    if (seen.has(identity)) continue;
    seen.add(identity);
    const key = rangeKey(a.practice!.range);
    const group = groups.get(key) || { recent: [], medal: "none" as Medal };
    let { recent, medal } = group;
    recent = [
      ...recent.filter(
        (old) =>
          (old.game?.signature ?? old.notes) !== (a.game?.signature ?? a.notes),
      ),
      a,
    ].slice(-5);
    for (const name of ["bronze", "silver", "gold"] as const) {
      const count = recent.filter(
        (a) =>
          (name === "bronze" || a.practice!.curriculum!.version >= 2) &&
          qualifiesForStep(
            s,
            a.metrics,
            name,
            a.practice!.curriculum!.version === 1,
          ),
      ).length;
      if (
        count >= MEDALS[name].required &&
        ["none", "bronze", "silver", "gold"].indexOf(name) >
          ["none", "bronze", "silver", "gold"].indexOf(medal)
      )
        medal = name;
    }
    groups.set(key, { recent, medal });
  }
  const recent = groups.get(rangeKey(range))?.recent || [];
  const medals: Medal[] = ["none", "bronze", "silver", "gold"];
  const medal = [...groups.values()].reduce<Medal>(
    (best, g) =>
      medals.indexOf(g.medal) > medals.indexOf(best) ? g.medal : best,
    "none",
  );
  const nextMedal: Exclude<Medal, "none"> =
    medal === "none" ? "bronze" : medal === "bronze" ? "silver" : "gold";
  const count = recent.filter(
    (a) =>
      (nextMedal === "bronze" || a.practice!.curriculum!.version >= 2) &&
      qualifiesForStep(
        s,
        a.metrics,
        nextMedal,
        a.practice!.curriculum!.version === 1,
      ),
  ).length;
  const passed = medal !== "none";
  return {
    medal,
    passed,
    nextMedal,
    towardNext: medal === "gold" ? 5 : count,
    needed: MEDALS[nextMedal].required,
    completed: passed ? 3 : Math.min(3, count),
    attempts: recent.length,
    recent,
    best: recent.length
      ? Math.max(...recent.map((a) => a.metrics.score))
      : null,
  };
}
export function chapterProgress(
  chapter: number,
  history: Attempt[],
  range: VoiceRange,
) {
  const required = SKILL_STEPS.filter(
    (s) => s.chapter === chapter && !s.optional && stepFitsRange(s, range),
  );
  const completed = required.filter(
    (s) => skillProgress(s, history, range).passed,
  ).length;
  return {
    completed,
    required: required.length,
    passed: completed === required.length,
  };
}
export function chapterUnlocked(
  chapter: number,
  history: Attempt[],
  range: VoiceRange,
) {
  return CHAPTERS.filter((c) => c.id < chapter).every(
    (c) => chapterProgress(c.id, history, range).passed,
  );
}
export function stepUnlocked(
  s: SkillStep,
  history: Attempt[],
  range: VoiceRange,
) {
  // Previously earned lessons remain accessible, including the old piano chain.
  return (
    SKILL_STEPS.some((step) => step.id === s.id) &&
    stepFitsRange(s, range) &&
    (skillProgress(s, history, range).passed ||
      chapterUnlocked(s.chapter, history, range) ||
      legacyStepOpen(s, history, range))
  );
}
function legacyStepOpen(s: SkillStep, history: Attempt[], range: VoiceRange) {
  const old = LEGACY_STEPS.find((step) => step.id === s.id);
  if (!old) return false;
  const before = history.filter(
    (a) => a.practice?.curriculum && a.practice.curriculum.version <= 2,
  );
  if (!before.length) return false;
  // Only pre-migration evidence can establish an earlier open chapter. New
  // attempts cannot accidentally unlock the old shorter route for new users.
  return LEGACY_STEPS.filter(
    (step) => step.chapter < old.chapter && !step.optional,
  ).every((step) => skillProgress(step, before, range).passed);
}
export function currentStep(
  history: Attempt[],
  range: VoiceRange,
  includeSupport = false,
) {
  return (
    SKILL_STEPS.find(
      (s) =>
        !s.optional &&
        !skillProgress(s, history, range).passed &&
        stepUnlocked(s, history, range),
    ) ||
    SKILL_STEPS.find(
      (s) =>
        (includeSupport || s.aids.piano === "none") &&
        !skillProgress(s, history, range).passed &&
        stepUnlocked(s, history, range),
    ) ||
    SKILL_STEPS.filter((s) => !s.optional && stepFitsRange(s, range)).at(-1)!
  );
}
export const stepSequence = sequenceName;
