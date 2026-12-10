import { scoreTargets } from "./evidence";
import { EXERCISES, centsBetween } from "./exercises";
import type { Exercise, Target, VoiceRange } from "./exercises";
import { makePracticeRound } from "./practice";
import type { Metrics, PitchFrame } from "./scoring";

export const GAME_IDS = [
  "detective",
  "missing",
  "transpose",
  "glide",
  "ground",
  "harmony",
  "memory",
] as const;
export type GameId = (typeof GAME_IDS)[number];
export const GAME_VERSION = 1;
export const GAME_LEVELS: Record<GameId, string[]> = {
  detective: [
    "Judge one note, then correct it.",
    "Judge each note of a two-note phrase, then correct the phrase.",
    "Find the weakest note in a three-note phrase, then correct it.",
  ],
  missing: [
    "Fill the last note of a two-note phrase.",
    "Fill a missing note inside a three-note phrase.",
    "Fill two missing notes in a five-note phrase.",
  ],
  transpose: [
    "Move two notes by 1–2 semitones, from a new audible starting note.",
    "Move three notes by up to four semitones, with only a new starting note.",
    "Move five notes by up to five semitones, with no live pitch guide.",
  ],
  glide: [
    "Glide two semitones with a live voice marker.",
    "Glide 3–5 semitones. The landing is visible, but your voice marker is hidden.",
    "Glide 4–7 semitones. Hear the endpoints, then sing without pitch guidance.",
  ],
  ground: [
    "Hold for four seconds against one other note, with live guidance.",
    "Hold for five seconds against moving piano notes, without live pitch feedback.",
    "Keep your note through changing chords, without live pitch feedback.",
  ],
  harmony: [
    "Hear your missing third first, then add it to the chord with live guidance.",
    "Find the missing major third from the piano’s root and fifth. No target cue or live guide.",
    "Follow the missing major third through two chords. Only the first target note is given.",
  ],
  memory: [
    "Remember a note through two seconds of silence. No live pitch guide.",
    "Remember a note through four seconds of silence. No live pitch guide.",
    "Keep the first note in mind for six seconds, while other notes are played.",
  ],
};
export const GAME_INFO: Record<
  GameId,
  {
    title: string;
    family: "match" | "hold" | "interval" | "melody";
    color: string;
    subtitle: string;
    instructions: string;
  }
> = {
  detective: {
    title: "Pitch Detective",
    family: "match",
    color: "#d8b8ec",
    subtitle: "Listen. Decide. Try again.",
    instructions:
      "Sing, compare your recording with the piano, and judge your pitch before correcting it. Your judgment and singing are measured separately.",
  },
  missing: {
    title: "Missing Notes",
    family: "melody",
    color: "#edb68d",
    subtitle: "Your voice is the missing piece.",
    instructions:
      "Learn the phrase. The piano leaves gaps for you to fill with your voice. Sing only in the empty spaces.",
  },
  transpose: {
    title: "Transpose It",
    family: "melody",
    color: "#b6b9f1",
    subtitle: "Same shape. A new beginning.",
    instructions:
      "Listen to the phrase, then hear a new starting note. Sing the same pattern from that new note. Feedback comes afterwards.",
  },
  glide: {
    title: "Glide & Land",
    family: "interval",
    color: "#a4d5cc",
    subtitle: "Let your voice find its landing.",
    instructions:
      "Hear the two notes, then follow Hold · Glide · Land. Start on the first note, keep your voice connected as you slide, and hold the second note. There is no exact curve to copy; stay comfortable and do not force your voice.",
  },
  ground: {
    title: "Hold Your Ground",
    family: "hold",
    color: "#bed299",
    subtitle: "Keep your note. Let the music move.",
    instructions:
      "Hear your note and hold it while different piano notes play around you. Keep your own pitch steady. Headphones required.",
  },
  harmony: {
    title: "Harmony Builder",
    family: "melody",
    color: "#efbc84",
    subtitle: "Complete the chord with your voice.",
    instructions:
      "The piano plays the root and fifth. Sing the missing major third to complete the chord. Headphones required.",
  },
  memory: {
    title: "Pitch Memory",
    family: "match",
    color: "#dbb9d1",
    subtitle: "Keep a little light in your mind.",
    instructions:
      "Listen to the note, keep it in your mind during the pause, then sing it back. Your answer stays hidden until the result.",
  },
};
export type GameChallenge = {
  version: 1;
  format: GameId;
  tier: number;
  reference: Target[];
  prepare: number;
  between: Target[];
  backing: Target[];
  phrase: Target[];
  holes: number[];
  responseSeconds: number;
  shift: number;
  signature: string;
};
export type GameTrial = { targets: Target[]; game: GameChallenge };
export type PitchJudgment = "low" | "close" | "high";
export type GameResult = {
  version: 1;
  format: GameId;
  signature: string;
  signedCents: (number | null)[];
  noteCoverage: number[];
  movementCoverage?: number;
  movementSmoothness?: number;
  firstScore?: number;
  measurementVersion?: 2;
  correctedScore?: number;
  judgments?: PitchJudgment[];
  judgmentAccuracy?: number | null;
  correctionGain?: number;
  focusedNote?: number;
};
const note = (midi: number, start = 0, duration = 1.5): Target => ({
  midi,
  start,
  duration,
});
const seq = (midis: number[], seconds: number) =>
  midis.map((m, i) => note(m, i * seconds, seconds));
const end = (targets: Target[]) =>
  Math.max(0, ...targets.map((t) => t.start + t.duration));
const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;
const choose = <T>(a: T[], random: () => number) =>
  a[Math.min(a.length - 1, Math.max(0, Math.floor(random() * a.length)))];
export function gameExercise(format: GameId, tier: number): Exercise {
  const source =
    format === "ground"
      ? "hold"
      : format === "glide"
        ? "small"
        : ["missing", "transpose", "detective"].includes(format)
          ? tier === 1
            ? format === "detective"
              ? "match"
              : "small"
            : tier === 2
              ? format === "detective"
                ? "small"
                : "three"
              : format === "detective"
                ? "three"
                : "melody"
          : format === "harmony" && tier === 3
            ? "small"
            : "match";
  const ex = EXERCISES.find((e) => e.id === source)!;
  return {
    ...ex,
    id: `game-${format}`,
    title: GAME_INFO[format].title,
    description: GAME_INFO[format].subtitle,
    instruction: GAME_INFO[format].instructions,
    pattern: source,
    settle: format === "ground" ? 0.3 : 0.1,
    weights: format === "ground" ? [0.45, 0.55, 0] : [0.85, 0.15, 0],
    accompanied: format === "ground" || format === "harmony",
  };
}
function challenge(
  format: GameId,
  tier: number,
  midis: number[],
  range: VoiceRange,
  random: () => number,
): GameTrial | null {
  let targets = seq(midis, midis.length === 1 ? 3 : 1.5);
  const game: GameChallenge = {
    version: 1,
    format,
    tier,
    reference: targets.map((n) => ({ ...n })),
    prepare: 1.5,
    between: [],
    backing: [],
    phrase: [],
    holes: [],
    responseSeconds: end(targets),
    shift: 0,
    signature: "",
  };
  if (format === "memory") {
    game.prepare = [2, 4, 6][tier - 1];
    if (tier === 3)
      game.between = [
        note(
          choose(
            Array.from(
              { length: range.high - range.low + 1 },
              (_, i) => range.low + i,
            ).filter((m) => m !== midis[0]),
            random,
          ),
          1.5,
          0.7,
        ),
        note(
          choose(
            [range.low, range.high].filter((m) => m !== midis[0]),
            random,
          ),
          3.2,
          0.7,
        ),
      ];
  } else if (format === "missing") {
    const seconds = [1.6, 1.5, 1.3][tier - 1];
    game.reference = seq(midis, seconds);
    game.phrase = midis.map((m, i) => note(m, i * (seconds + 0.8), seconds));
    game.holes =
      tier === 1
        ? [1]
        : tier === 2
          ? [choose([1, 2], random)]
          : choose(
              [
                [0, 2],
                [1, 3],
                [2, 4],
              ],
              random,
            );
    targets = game.phrase.filter((_, i) => game.holes.includes(i));
    game.backing = game.phrase.filter((_, i) => !game.holes.includes(i));
    game.responseSeconds = end(game.phrase);
  } else if (format === "transpose") {
    const maxShift = [2, 4, 5][tier - 1];
    const shifts = Array.from(
      { length: maxShift * 2 + 1 },
      (_, i) => i - maxShift,
    ).filter(
      (s) =>
        s !== 0 &&
        midis.every((m) => m + s >= range.low && m + s <= range.high),
    );
    if (!shifts.length) return null;
    game.shift = choose(shifts, random);
    game.reference = seq(midis, 1.3);
    targets = seq(
      midis.map((m) => m + game.shift),
      1.5,
    );
    game.prepare = 2.8;
    game.between = [note(targets[0].midi, 0.35, 1.2)];
    game.responseSeconds = end(targets);
  } else if (format === "glide") {
    game.reference = seq(midis, 1.1);
    targets = [note(midis[0], 0, 0.8), note(midis[1], 3, 1.5)];
    game.responseSeconds = 4.5;
  } else if (format === "ground") {
    const duration = tier === 1 ? 4 : 5;
    targets = [note(midis[0], 0, duration)];
    game.reference = [note(midis[0], 0, 1.5)];
    game.backing =
      tier === 1
        ? [note(midis[0] - 7, 0, duration)]
        : tier === 2
          ? [note(midis[0] - 7, 0, 2.5), note(midis[0] - 5, 2.5, 2.5)]
          : [
              note(midis[0] - 7, 0, 2.5),
              note(midis[0] - 4, 0, 2.5),
              note(midis[0] - 5, 2.5, 2.5),
              note(midis[0] - 2, 2.5, 2.5),
            ];
    game.responseSeconds = duration;
  } else if (format === "harmony") {
    targets = seq(midis, 3);
    game.backing = targets.flatMap((t) => [
      note(t.midi - 4, t.start, t.duration),
      note(t.midi + 3, t.start, t.duration),
    ]);
    game.reference =
      tier === 2
        ? [note(midis[0] - 4, 0, 1.5), note(midis[0] + 3, 0, 1.5)]
        : [note(midis[0], 0, 1.5)];
    game.responseSeconds = end(targets);
  }
  if (!game.phrase.length) game.phrase = targets.map((t) => ({ ...t }));
  game.signature = signatureOf(targets, game);
  return { targets, game };
}
function signatureOf(targets: Target[], game: GameChallenge) {
  return `${game.format}:${game.tier}:${game.reference.map((t) => t.midi).join(",")}>${targets.map((t) => `${t.midi}@${t.start}`).join(",")}:h${game.holes.join(",")}:s${game.shift}:b${game.between.map((t) => t.midi).join(",")}`;
}
/** Finite candidate sampling keeps every voiced target in range, including
 * narrow registers. Playback accompaniment is not part of the vocal range. */
export function makeGameRound(
  format: GameId,
  tier: number,
  range: VoiceRange,
  recent: string[] = [],
  random = Math.random,
): GameTrial[] {
  if (
    !GAME_IDS.includes(format) ||
    ![1, 2, 3].includes(tier) ||
    range.high - range.low < 7 ||
    range.low < 36 ||
    range.high > 84
  )
    throw new Error("Invalid game level or voice range.");
  const candidates: number[][] = [];
  if (format === "glide") {
    const distances = tier === 1 ? [2] : tier === 2 ? [3, 4, 5] : [4, 5, 7];
    for (let m = range.low; m <= range.high; m++)
      for (const d of distances)
        for (const direction of [-1, 1])
          if (m + d * direction >= range.low && m + d * direction <= range.high)
            candidates.push([m, m + d * direction]);
  } else if (
    ["memory", "ground"].includes(format) ||
    (format === "harmony" && tier < 3)
  ) {
    for (let m = range.low; m <= range.high; m++) candidates.push([m]);
  } else {
    const exercise = gameExercise(format, tier);
    for (let i = 0; i < 6; i++)
      candidates.push(
        ...makePracticeRound(exercise, range, [], random).map((ts) =>
          ts.map((t) => t.midi),
        ),
      );
    // A fifth-wide fallback guarantees transposition room in a seven-semitone
    // register, even if the RNG repeatedly selects a wider musical contour.
    if (format === "transpose")
      for (const shape of tier === 1
        ? [
            [0, 2],
            [2, 0],
          ]
        : tier === 2
          ? [
              [0, 2, 4],
              [4, 2, 0],
              [0, 4, 2],
            ]
          : [
              [0, 2, 4, 2, 0],
              [4, 2, 0, 2, 4],
            ])
        for (
          let root = range.low;
          root <= range.high - Math.max(...shape);
          root++
        )
          candidates.push(shape.map((n) => n + root));
  }
  const all = new Map<string, GameTrial>();
  for (const notes of candidates) {
    const trial = challenge(format, tier, notes, range, random);
    if (trial) all.set(trial.game.signature, trial);
  }
  const pool = [...all.values()],
    out: GameTrial[] = [];
  while (out.length < 5 && pool.length) {
    const varied = pool.filter(
      (t) =>
        !out.some(
          (o) =>
            o.targets.map((n) => n.midi).join(",") ===
            t.targets.map((n) => n.midi).join(","),
        ),
    );
    const available = varied.length ? varied : pool;
    const fresh = available.filter((t) => !recent.includes(t.game.signature));
    const chosen = choose(fresh.length ? fresh : available, random);
    out.push(chosen);
    pool.splice(pool.indexOf(chosen), 1);
  }
  if (out.length !== 5) throw new Error("This game needs a wider voice range.");
  return out;
}

/** Score only expected vocal windows. Silence and piano-only slots are never
 * counted as either voiced coverage or missed singing. */
export function scoreGameTargets(
  exercise: Exercise,
  targets: Target[],
  frames: PitchFrame[],
) {
  return scoreTargets(exercise, targets, frames);
}
export function gameNoteMeasurements(targets: Target[], frames: PitchFrame[]) {
  return targets.map((t) => {
    const bins = new Map<number, number | null>();
    for (const f of frames) {
      if (
        !Number.isFinite(f.time) ||
        f.time + 1e-8 < t.start ||
        f.time >= t.start + t.duration - 1e-8
      )
        continue;
      const bin = Math.floor((f.time - t.start + 1e-8) / 0.05);
      if (!bins.has(bin))
        bins.set(
          bin,
          f.hz && Number.isFinite(f.hz) && f.hz >= 65 && f.hz <= 1500
            ? centsBetween(f.hz, t.midi)
            : null,
        );
    }
    const values = [...bins.values()].filter((v): v is number => v !== null);
    return {
      signed: values.length ? mean(values) : null,
      absolute: values.length ? mean(values.map(Math.abs)) : null,
      coverage: Math.min(
        1,
        values.length / Math.ceil((t.duration - 1e-8) / 0.05),
      ),
    };
  });
}
export const judgePitch = (
  cents: number | null,
  coverage: number,
): PitchJudgment | null =>
  cents === null || coverage < 0.9
    ? null
    : cents < -25
      ? "low"
      : cents > 25
        ? "high"
        : "close";
export function scoreGame(
  trial: GameTrial,
  frames: PitchFrame[],
  first?: { frames: PitchFrame[]; judgments: PitchJudgment[]; focus?: number },
): { metrics: Metrics; game: GameResult } {
  const ex = gameExercise(trial.game.format, trial.game.tier);
  const metrics = scoreGameTargets(ex, trial.targets, frames);
  const uncappedScore = metrics.score;
  const notes = gameNoteMeasurements(trial.targets, frames);
  const game: GameResult = {
    version: 1,
    format: trial.game.format,
    signature: trial.game.signature,
    signedCents: notes.map((n) => n.signed),
    noteCoverage: notes.map((n) => n.coverage),
  };
  // Every expected note matters: high aggregate accuracy cannot conceal one
  // missing or substantially wrong answer in a phrase.
  const noteScores = trial.targets.map((t) =>
    scoreGameTargets(ex, [t], frames),
  );
  if (
    noteScores.some(
      (m) =>
        m.coverage < 0.9 || m.accuracyCents === null || m.accuracyCents > 50,
    )
  )
    metrics.score = Math.min(79, metrics.score);
  if (trial.game.format === "glide") {
    const start = trial.targets[0].start + trial.targets[0].duration,
      finish = trial.targets[1].start;
    const movement = new Map<number, number>();
    for (const f of frames)
      if (
        f.time >= start &&
        f.time < finish &&
        f.hz &&
        Number.isFinite(f.hz) &&
        f.hz >= 65 &&
        f.hz <= 1500
      ) {
        const bin = Math.floor((f.time - start + 1e-8) / 0.05);
        if (!movement.has(bin))
          movement.set(bin, 69 + 12 * Math.log2(f.hz / 440));
      }
    const values = [...movement.entries()]
      .sort((a, b) => a[0] - b[0])
      .map(([, m]) => m);
    game.movementCoverage = Math.min(
      1,
      values.length / Math.ceil((finish - start - 1e-8) / 0.05),
    );
    const distance = Math.abs(trial.targets[1].midi - trial.targets[0].midi);
    const direction = Math.sign(trial.targets[1].midi - trial.targets[0].midi);
    const travel =
      values.length > 1 ? (values.at(-1)! - values[0]) * direction : 0;
    const jump = values
      .slice(1)
      .some((m, i) => Math.abs(m - values[i]) > Math.max(1.2, distance * 0.45));
    game.movementSmoothness = jump
      ? 0
      : Math.min(100, Math.max(0, (travel / distance) * 100));
    if (game.movementCoverage < 0.8 || travel < distance * 0.55 || jump)
      metrics.score = Math.min(79, metrics.score);
  }
  if (first) {
    const initial = gameNoteMeasurements(trial.targets, first.frames);
    const actual = initial.map((n) =>
      n.absolute !== null && n.absolute > 40 && Math.abs(n.signed ?? 0) <= 25
        ? null
        : judgePitch(n.signed, n.coverage),
    );
    game.firstScore = scoreGameTargets(ex, trial.targets, first.frames).score;
    game.judgments = first.judgments;
    game.judgmentAccuracy = actual.some((v) => v === null)
      ? null
      : Math.round(
          (actual.filter((j, i) => j === first.judgments[i]).length /
            actual.length) *
            100,
        );
    if (first.focus !== undefined) {
      game.focusedNote = first.focus;
      const worst = Math.max(...initial.map((n) => n.absolute ?? Infinity));
      game.judgmentAccuracy = actual.some((v) => v === null)
        ? null
        : first.focus === -1
          ? actual.every((j) => j === "close")
            ? 100
            : 0
          : first.focus >= 0 &&
              first.focus < actual.length &&
              worst > 25 &&
              (initial[first.focus].absolute ?? 0) >= worst - 5 &&
              actual[first.focus] === first.judgments[first.focus]
            ? 100
            : 0;
    }
    game.measurementVersion = 2;
    game.correctedScore = uncappedScore;
    game.correctionGain = uncappedScore - game.firstScore;
    // Correct singing alone cannot complete a detective challenge whose
    // judgment was missing or incorrect. Both measurements remain visible.
    if (game.judgmentAccuracy !== 100)
      metrics.score = Math.min(79, metrics.score);
  } else if (trial.game.format === "detective")
    metrics.score = Math.min(79, metrics.score);
  return { metrics, game };
}

export function isGameResult(value: unknown): value is GameResult {
  if (!value || typeof value !== "object") return false;
  const g = value as GameResult;
  const finite = (n: unknown): n is number =>
    typeof n === "number" && Number.isFinite(n);
  return (
    g.version === 1 &&
    (g.measurementVersion === undefined ||
      (g.measurementVersion === 2 &&
        g.format === "detective" &&
        finite(g.correctedScore) &&
        g.correctedScore >= 0 &&
        g.correctedScore <= 100 &&
        finite(g.firstScore) &&
        g.correctionGain === g.correctedScore - g.firstScore)) &&
    GAME_IDS.includes(g.format) &&
    typeof g.signature === "string" &&
    g.signature.length < 2000 &&
    Array.isArray(g.signedCents) &&
    g.signedCents.length > 0 &&
    g.signedCents.length <= 5 &&
    g.signedCents.every((n) => n === null || finite(n)) &&
    Array.isArray(g.noteCoverage) &&
    g.noteCoverage.length === g.signedCents.length &&
    g.noteCoverage.every((n) => finite(n) && n >= 0 && n <= 1) &&
    (g.judgments === undefined ||
      (Array.isArray(g.judgments) &&
        g.judgments.length === g.signedCents.length &&
        g.judgments.every((v) => ["low", "close", "high"].includes(v)))) &&
    (g.focusedNote === undefined ||
      (Number.isInteger(g.focusedNote) &&
        g.focusedNote >= -1 &&
        g.focusedNote < g.signedCents.length)) &&
    (g.movementCoverage === undefined ||
      (finite(g.movementCoverage) &&
        g.movementCoverage >= 0 &&
        g.movementCoverage <= 1)) &&
    [g.movementSmoothness, g.firstScore].every(
      (n) => n === undefined || (finite(n) && n >= 0 && n <= 100),
    ) &&
    (g.correctionGain === undefined ||
      (finite(g.correctionGain) && Math.abs(g.correctionGain) <= 100)) &&
    (g.judgmentAccuracy === undefined ||
      g.judgmentAccuracy === null ||
      (finite(g.judgmentAccuracy) &&
        g.judgmentAccuracy >= 0 &&
        g.judgmentAccuracy <= 100))
  );
}
export function validGameTrial(
  value: unknown,
  range: VoiceRange,
  format: GameId,
  tier: number,
): value is GameTrial {
  if (!value || typeof value !== "object") return false;
  const t = value as GameTrial,
    g = t.game;
  const notes = (a: unknown, sung = false) =>
    Array.isArray(a) &&
    a.length <= 20 &&
    a.every(
      (n) =>
        n &&
        Number.isInteger(n.midi) &&
        n.midi >= (sung ? range.low : 24) &&
        n.midi <= (sung ? range.high : 96) &&
        Number.isFinite(n.start) &&
        n.start >= 0 &&
        Number.isFinite(n.duration) &&
        n.duration >= 0.1 &&
        n.duration <= 10 &&
        n.start + n.duration <= 40,
    );
  return (
    !!g &&
    g.version === 1 &&
    g.format === format &&
    g.tier === tier &&
    typeof g.signature === "string" &&
    g.signature.length > 0 &&
    g.signature.length < 2000 &&
    notes(t.targets, true) &&
    t.targets.length > 0 &&
    t.targets.length <= 5 &&
    notes(g.reference) &&
    g.reference.length > 0 &&
    notes(g.between) &&
    notes(g.backing) &&
    notes(g.phrase, true) &&
    g.phrase.length > 0 &&
    Array.isArray(g.holes) &&
    g.holes.every(
      (i) => Number.isInteger(i) && i >= 0 && i < g.phrase.length,
    ) &&
    Number.isFinite(g.prepare) &&
    g.prepare >= 1 &&
    g.prepare <= 8 &&
    end(g.between) <= g.prepare &&
    Number.isFinite(g.responseSeconds) &&
    g.responseSeconds >= end(t.targets) &&
    g.responseSeconds >= end(g.backing) &&
    g.responseSeconds <= 40 &&
    Number.isInteger(g.shift) &&
    Math.abs(g.shift) <= 5 &&
    validProtocol(t)
  );
}
// Cached plans keep their exact challenge, but must keep the same learning rule.
function validProtocol({ targets: ts, game: g }: GameTrial) {
  const same = (a: Target[], b: Target[]) =>
    a.length === b.length &&
    a.every(
      (t, i) =>
        t.midi === b[i].midi &&
        Math.abs(t.start - b[i].start) < 1e-8 &&
        Math.abs(t.duration - b[i].duration) < 1e-8,
    );
  const counts = [2, 3, 5];
  if (
    ![1, 2, 3].includes(g.tier) ||
    g.signature !== signatureOf(ts, g) ||
    ts.some(
      (t, i) => i > 0 && t.start < ts[i - 1].start + ts[i - 1].duration - 1e-8,
    ) ||
    new Set(g.holes).size !== g.holes.length ||
    (g.format !== "transpose" && g.shift !== 0) ||
    (g.format !== "missing" && g.holes.length > 0) ||
    (g.format !== "missing" && !same(ts, g.phrase)) ||
    Math.abs(g.responseSeconds - end(g.phrase)) > 1e-8
  )
    return false;
  if (
    !["memory", "transpose"].includes(g.format) &&
    (g.between.length || g.prepare !== 1.5)
  )
    return false;
  if (!["missing", "ground", "harmony"].includes(g.format) && g.backing.length)
    return false;
  switch (g.format) {
    case "detective":
      return (
        ts.length === g.tier &&
        same(ts, g.reference) &&
        same(
          ts,
          seq(
            ts.map((t) => t.midi),
            ts.length === 1 ? 3 : 1.5,
          ),
        )
      );
    case "memory":
      return (
        ts.length === 1 &&
        same(ts, g.reference) &&
        ts[0].start === 0 &&
        ts[0].duration === 3 &&
        g.prepare === [2, 4, 6][g.tier - 1] &&
        g.between.length === (g.tier === 3 ? 2 : 0) &&
        g.between.every(
          (t, i) =>
            t.midi !== ts[0].midi &&
            t.start === [1.5, 3.2][i] &&
            t.duration === 0.7,
        )
      );
    case "transpose":
      return (
        ts.length === counts[g.tier - 1] &&
        g.shift !== 0 &&
        Math.abs(g.shift) <= [2, 4, 5][g.tier - 1] &&
        g.prepare === 2.8 &&
        same(g.between, [note(ts[0].midi, 0.35, 1.2)]) &&
        same(
          g.reference,
          seq(
            ts.map((t) => t.midi - g.shift),
            1.3,
          ),
        ) &&
        same(
          ts,
          seq(
            ts.map((t) => t.midi),
            1.5,
          ),
        )
      );
    case "missing": {
      const seconds = [1.6, 1.5, 1.3][g.tier - 1];
      const validHoles =
        g.tier === 1
          ? [[1]]
          : g.tier === 2
            ? [[1], [2]]
            : [
                [0, 2],
                [1, 3],
                [2, 4],
              ];
      return (
        g.phrase.length === counts[g.tier - 1] &&
        validHoles.some((h) => h.join() === g.holes.join()) &&
        same(
          g.reference,
          seq(
            g.phrase.map((t) => t.midi),
            seconds,
          ),
        ) &&
        same(
          g.phrase,
          g.phrase.map((t, i) => note(t.midi, i * (seconds + 0.8), seconds)),
        ) &&
        same(
          ts,
          g.phrase.filter((_, i) => g.holes.includes(i)),
        ) &&
        same(
          g.backing,
          g.phrase.filter((_, i) => !g.holes.includes(i)),
        )
      );
    }
    case "glide":
      return (
        ts.length === 2 &&
        (g.tier === 1 ? [2] : g.tier === 2 ? [3, 4, 5] : [4, 5, 7]).includes(
          Math.abs(ts[1].midi - ts[0].midi),
        ) &&
        same(ts, [note(ts[0].midi, 0, 0.8), note(ts[1].midi, 3, 1.5)]) &&
        same(
          g.reference,
          seq(
            ts.map((t) => t.midi),
            1.1,
          ),
        )
      );
    case "ground": {
      if (ts.length !== 1) return false;
      const m = ts[0].midi,
        d = g.tier === 1 ? 4 : 5;
      const backing =
        g.tier === 1
          ? [note(m - 7, 0, d)]
          : g.tier === 2
            ? [note(m - 7, 0, 2.5), note(m - 5, 2.5, 2.5)]
            : [
                note(m - 7, 0, 2.5),
                note(m - 4, 0, 2.5),
                note(m - 5, 2.5, 2.5),
                note(m - 2, 2.5, 2.5),
              ];
      return (
        same(ts, [note(m, 0, d)]) &&
        same(g.reference, [note(m, 0, 1.5)]) &&
        same(g.backing, backing)
      );
    }
    case "harmony":
      return (
        ts.length === (g.tier === 3 ? 2 : 1) &&
        same(
          ts,
          seq(
            ts.map((t) => t.midi),
            3,
          ),
        ) &&
        same(
          g.backing,
          ts.flatMap((t) => [
            note(t.midi - 4, t.start, t.duration),
            note(t.midi + 3, t.start, t.duration),
          ]),
        ) &&
        same(
          g.reference,
          g.tier === 2
            ? [note(ts[0].midi - 4, 0, 1.5), note(ts[0].midi + 3, 0, 1.5)]
            : [note(ts[0].midi, 0, 1.5)],
        )
      );
  }
}
