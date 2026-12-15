import { MATCH_SECONDS } from "./pitchGoal";
import type { TakeEvidence } from "./evidence";
import { EXERCISES, exerciseFitsRange } from "./exercises";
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
    "Sing with the guide. Match it for one second in any turn.",
    { optional: true, central: true },
  ),
  step(
    "match",
    1,
    "match",
    "Match pitch",
    "Listen first. Sing the same note on “ah” when the bar reaches the line.",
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
    "Sing two notes a small step apart, up or down.",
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
    "Find notes across your whole range with more precision.",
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
// A chapter offers a choice. Advanced games and headphone-only steps
// must never be the only way forward.
export const CHAPTERS = [
  { id: 0, title: "First notes", goal: 1 },
  { id: 1, title: "Notes in motion", goal: 1 },
  { id: 2, title: "Wider leaps", goal: 2 },
  { id: 3, title: "Short phrases", goal: 2 },
  { id: 4, title: "Steady & precise", goal: 2 },
  { id: 5, title: "Your own melody", goal: 2 },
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
    "match-1",
    "support-1",
    "glide-1",
    "hold-1",
    "detective-1",
    "attack-1",
    "memory-1",
  ],
  [
    "interval-1",
    "support-2",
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
const retiredFormats = new Set<GameId>([
  "detective",
  "glide",
  "memory",
  "transpose",
]);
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
  const round = makePracticeRound(
    stepExercise(s),
    stepRange(s, range),
    recent,
    random,
  );
  if (!isFirstMatch(s)) return round;
  // Same five varied notes and scoring protocol. Start near the centre, then
  // visit neighbouring pitches before trying the wider jumps.
  const centre = (range.low + range.high) / 2;
  const ordered: Target[][] = [];
  while (round.length) {
    const from = ordered.at(-1)?.[0].midi ?? centre;
    const distance = (t: Target[]) =>
      Math.abs(t[0].midi - from) +
      (round.length > 1 &&
      (ordered.at(-1)?.[0].midi === t[0].midi ||
        (!ordered.length && sequenceName(t) === recent.at(-1)))
        ? 3
        : 0);
    const closest = round.reduce((a, b) =>
      distance(a) <= distance(b) ? a : b,
    );
    ordered.push(...round.splice(round.indexOf(closest), 1));
  }
  return ordered;
}
export type Medal = "none" | "bronze" | "silver" | "gold";
type Earnable = Exclude<Medal, "none">;
const awards: Earnable[] = ["bronze", "silver", "gold"];
export const isFirstMatch = (s: SkillStep) =>
  s.id === "match-1" || s.id === "support-1";
export function medalRule(s: SkillStep, medal: Earnable = "bronze") {
  const level = Math.min(2, s.tier - 1);
  const bronze = medal === "bronze";
  if (bronze && isFirstMatch(s)) {
    // Older evidence has no frame-level time on target. Apply a conservative
    // alternative using only the actual saved measurements for that attempt.
    return {
      required: 1,
      score: 50,
      coverage: 0.6,
      accuracy: 45,
      stability: 35,
      firstMatch: true,
    };
  }
  return {
    required: bronze ? [2, 2, 3][level] : medal === "silver" ? 4 : 5,
    score: bronze ? [55, 65, 75][level] : medal === "silver" ? 90 : 95,
    coverage: bronze ? [0.65, 0.75, 0.85][level] : 0.95,
    accuracy: (bronze ? [45, 35, 25] : [35, 25, 15])[level],
    stability: (bronze ? [35, 25, 18] : [30, 20, 15])[level],
    firstMatch: false,
  };
}

export function qualifiesForStep(
  s: SkillStep,
  m: Metrics,
  medal: Earnable = "bronze",
  legacy = false,
  take?: TakeEvidence,
) {
  const rule = medalRule(s, medal);
  const matched = take?.notes[0]?.matchedSeconds;
  if (rule.firstMatch && matched !== undefined)
    return matched >= MATCH_SECONDS && m.coverage > 0;
  // Never let a great average hide a skipped note under the more accessible
  // bronze rules. Previously earned medals predate the new time-on-note field.
  if (
    take &&
    matched !== undefined &&
    take.notes.length > 1 &&
    take.notes.some(
      (n) =>
        n.metrics.coverage < 0.5 ||
        n.metrics.accuracyCents === null ||
        n.metrics.accuracyCents > 60,
    )
  )
    return false;
  return (
    m.score >= rule.score &&
    m.coverage >= rule.coverage &&
    m.accuracyCents !== null &&
    m.accuracyCents <= rule.accuracy &&
    (s.family !== "hold" ||
      (m.stabilityCents !== null && m.stabilityCents <= rule.stability)) &&
    (legacy ||
      s.family !== "attack" ||
      (m.onsetCents !== null && m.onsetCents <= rule.accuracy))
  );
}

export function qualifyingAttempt(
  s: SkillStep,
  a: Attempt,
  medal: Earnable = "bronze",
) {
  const legacy = a.practice?.curriculum?.version === 1;
  return (
    (!legacy || medal === "bronze") &&
    qualifiesForStep(s, a.metrics, medal, legacy, a.evidence?.take)
  );
}

export function stepRequirement(
  s: SkillStep,
  medal: Earnable = "bronze",
  range?: VoiceRange,
) {
  const rule = medalRule(s, medal);
  if (rule.firstMatch)
    return "Spend 1 second on target in any one turn. Small breaks are fine.";
  const repeat = range && singleNoteCount(s, range) < rule.required;
  const phrase = s.format
    ? (s.format === "missing" && s.tier === 3) ||
      (s.format === "harmony" && s.tier === 3)
    : stepExercise(s).offsets.length > 1;
  return `Score ${rule.score}+ on ${rule.required} of your last 5 ${repeat ? "turns, using every available note" : "different sequences"}. Sing for at least ${Math.round(rule.coverage * 100)}% of the time and stay within ${rule.accuracy} cents on average${s.family === "hold" ? `, with variation up to ${rule.stability} cents` : s.family === "attack" ? ", including the first sound" : ""}.${phrase ? " Sing at least half of each note within 60 cents on average." : ""}`;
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
// Small comfort ranges can contain fewer than five distinct single notes.
// Only then may separate turns on the same note count, with all pitches used.
function singleNoteCount(s: SkillStep, range: VoiceRange) {
  return !s.format && stepExercise(s).offsets.length === 1
    ? range.high - range.low + 1
    : Infinity;
}
type EvidenceGroup = { recent: Attempt[]; turns: Attempt[]; capacity: number };
function credit(s: SkillStep, name: Earnable, group?: EvidenceGroup) {
  if (!group) return 0;
  const { required } = medalRule(s, name);
  if (group.capacity >= required)
    return group.recent.filter((a) => qualifyingAttempt(s, a, name)).length;
  const hits = group.turns.filter((a) => qualifyingAttempt(s, a, name));
  const distinct = new Set(hits.map((a) => a.notes)).size;
  return Math.min(hits.length, distinct + required - group.capacity);
}

export function skillProgress(
  s: SkillStep,
  history: Attempt[],
  range: VoiceRange,
) {
  // Earned medals survive a range change, but evidence from different ranges
  // never combines to earn one. Recent metrics stay in the current range.
  const groups = new Map<string, EvidenceGroup>();
  const rangeKey = (r: VoiceRange) => `${r.low}:${r.high}`;
  const seen = new Set<string>();
  const all = history
    .filter((a) => a.practice && comparableAttempt(s, a, a.practice.range))
    .sort((a, b) => Date.parse(a.date) - Date.parse(b.date));
  let earned = -1;
  for (const a of all) {
    const c = a.practice!.curriculum!;
    const identity = JSON.stringify([c.session, c.task]);
    if (seen.has(identity)) continue;
    seen.add(identity);
    const key = rangeKey(a.practice!.range);
    const group: EvidenceGroup = groups.get(key) || {
      recent: [],
      turns: [],
      capacity: singleNoteCount(s, a.practice!.range),
    };
    group.recent = [
      ...group.recent.filter(
        (old) =>
          (old.game?.signature ?? old.notes) !== (a.game?.signature ?? a.notes),
      ),
      a,
    ].slice(-5);
    group.turns.push(a);
    if (group.turns.length > 5) group.turns.shift();
    for (let rank = awards.length - 1; rank > earned; rank--) {
      const name = awards[rank];
      if (credit(s, name, group) >= medalRule(s, name).required) {
        earned = rank;
        break;
      }
    }
    groups.set(key, group);
  }
  const group = groups.get(rangeKey(range));
  const recent = group?.recent || [];
  const medal: Medal = earned < 0 ? "none" : awards[earned];
  const nextMedal = awards[Math.min(2, earned + 1)];
  const count = credit(s, nextMedal, group);
  const passed = medal !== "none";
  const needed = medalRule(s, nextMedal).required;
  return {
    medal,
    passed,
    nextMedal,
    towardNext: medal === "gold" ? needed : count,
    needed,
    completed: passed ? medalRule(s).required : count,
    attempts: recent.length,
    recent,
    latestTurns: group?.turns ?? [],
    best: recent.length
      ? Math.max(...recent.map((a) => a.metrics.score))
      : null,
  };
}

export const countsForChapter = (s: SkillStep) =>
  !s.optional || s.chapter === 0;
export const chapterSteps = (chapter: number) =>
  SKILL_STEPS.filter((s) => s.chapter === chapter);

/** Compute one snapshot per history change, never per frame of singing. */
export function pathProgress(history: Attempt[], range: VoiceRange) {
  const byStep = new Map<string, Attempt[]>();
  for (const a of history) {
    const id = a.practice?.curriculum?.step;
    if (!id) continue;
    const list = byStep.get(id) || [];
    list.push(a);
    byStep.set(id, list);
  }
  const retained = oldChapterAccess(byStep, range);
  const steps = SKILL_STEPS.map((s) => ({
    step: s,
    fits: stepFitsRange(s, range),
    progress: skillProgress(s, byStep.get(s.id) || [], range),
    open: false,
  }));
  let open = true;
  const chapters = CHAPTERS.map((chapter) => {
    const nodes = steps.filter((x) => x.step.chapter === chapter.id);
    for (const x of nodes) {
      x.open = x.fits && (open || x.progress.passed || retained.has(x.step.id));
    }
    const core = nodes.filter((x) => countsForChapter(x.step));
    // Keep an earned interval medal even if today's range only fits single notes.
    const required = Math.min(chapter.goal, core.filter((x) => x.fits).length);
    const completed = core.filter((x) => x.progress.passed).length;
    const passed = completed >= required;
    const result = { ...chapter, nodes, open, required, completed, passed };
    open = open && passed;
    return result;
  });
  const next = chapters.find((c) => !c.passed);
  const focus = next?.nodes.find(
    (x) => x.open && !x.progress.passed && !x.step.optional,
  );
  // Microphone and range advice concerns the last actual turns, even when
  // the same pitch reappears or the singer switches to a supported lesson.
  const starterTurns =
    focus && isFirstMatch(focus.step)
      ? steps
          .filter((x) => isFirstMatch(x.step))
          .flatMap((x) => x.progress.latestTurns)
          .sort((a, b) => Date.parse(a.date) - Date.parse(b.date))
          .slice(-3)
      : [];
  return { steps, chapters, focus, starterTurns, complete: !next };
}

export function chapterProgress(
  chapter: number,
  history: Attempt[],
  range: VoiceRange,
) {
  const { completed, required, passed } = pathProgress(history, range).chapters[
    chapter
  ];
  return { completed, required, passed };
}
export function chapterUnlocked(
  chapter: number,
  history: Attempt[],
  range: VoiceRange,
) {
  return pathProgress(history, range).chapters[chapter]?.open ?? false;
}
export function stepUnlocked(
  s: SkillStep,
  history: Attempt[],
  range: VoiceRange,
) {
  return pathProgress(history, range).steps.some(
    (x) => x.step.id === s.id && x.open,
  );
}

function oldChapterAccess(byStep: Map<string, Attempt[]>, range: VoiceRange) {
  const retained = new Set<string>();
  const earlier = new Map<string, Attempt[]>();
  for (const [id, attempts] of byStep) {
    const preMigration = attempts.filter(
      (a) => a.practice!.curriculum!.version <= 2,
    );
    if (preMigration.length) earlier.set(id, preMigration);
  }
  if (!earlier.size) return retained;
  // Only pre-migration results can establish earlier access. Compute each
  // previous chapter once, even when it opens several of today's lessons.
  for (const chapter of OLD_CHAPTERS) {
    const nodes = LEGACY_STEPS.filter((s) => s.chapter === chapter.id);
    for (const node of nodes) retained.add(node.id);
    if (
      !nodes.every(
        (s) =>
          s.optional || skillProgress(s, earlier.get(s.id) ?? [], range).passed,
      )
    )
      break;
  }
  return retained;
}
export function currentStep(
  history: Attempt[],
  range: VoiceRange,
  includeSupport = false,
) {
  const { steps, focus } = pathProgress(history, range);
  const remaining = steps.filter((x) => x.open && !x.progress.passed);
  return (
    focus ??
    remaining.find((x) => !x.step.optional) ??
    remaining.find((x) => includeSupport || x.step.aids.piano === "none") ??
    steps.filter((x) => x.open && !x.step.optional).at(-1)!
  ).step;
}
export const stepSequence = sequenceName;
