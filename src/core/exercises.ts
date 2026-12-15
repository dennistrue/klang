export type Exercise = {
  id: string;
  title: string;
  description: string;
  instruction: string;
  level: string;
  offsets: number[];
  seconds: number;
  settle: number;
  weights: [number, number, number];
  accompanied?: boolean;
  pattern?: string;
};
export type VoiceRange = { low: number; high: number };
export type Target = { midi: number; start: number; duration: number };
export const EXERCISES: Exercise[] = [
  {
    id: "match",
    title: "Find a note",
    description: "Listen. Sing. Find your match.",
    instruction:
      "Listen to the note and repeat it on a comfortable “ah”. You have a little time to settle into the pitch.",
    level: "Foundation",
    offsets: [0],
    seconds: 3,
    settle: 0.6,
    weights: [0.85, 0.15, 0],
  },
  {
    id: "hold",
    title: "Hold steady",
    description: "Give the note calm and stability.",
    instruction:
      "Hold an even “ah” throughout the exercise. Keep the pitch as steady as possible.",
    level: "Foundation",
    offsets: [0],
    seconds: 5,
    settle: 0.4,
    weights: [0.45, 0.55, 0],
  },
  {
    id: "attack",
    title: "Hit the note directly",
    description: "A confident start. Every time.",
    instruction:
      "Hear the note in your mind and hit it from your first sound. The first 250 ms of your note carry extra weight.",
    level: "Foundation",
    offsets: [0],
    seconds: 2,
    settle: 0,
    weights: [0.4, 0.1, 0.5],
  },
  {
    id: "small",
    title: "Small intervals",
    description: "Two notes. One small step.",
    instruction:
      "Repeat both notes at the same tempo. Follow the marker as you move to the next note.",
    level: "Developing",
    offsets: [0, 2],
    seconds: 1.5,
    settle: 0.15,
    weights: [0.7, 0.15, 0.15],
  },
  {
    id: "large",
    title: "Large intervals",
    description: "Find confidence in the leap.",
    instruction:
      "Repeat the leap. Prepare the next note and land on it without sliding up to it.",
    level: "Developing",
    offsets: [0, 7],
    seconds: 1.5,
    settle: 0.15,
    weights: [0.65, 0.15, 0.2],
  },
  {
    id: "three",
    title: "Three notes",
    description: "Join the notes together.",
    instruction:
      "Repeat the three notes in order. Sing a new “ah” on each note.",
    level: "Intermediate",
    offsets: [0, 4, 7],
    seconds: 1.2,
    settle: 0.12,
    weights: [0.7, 0.15, 0.15],
  },
  {
    id: "melody",
    title: "A little melody",
    description: "From individual notes to music.",
    instruction:
      "Listen to the whole melody. Then repeat the five notes at the same tempo, following the marker.",
    level: "Intermediate",
    offsets: [0, 2, 4, 7, 4],
    seconds: 1,
    settle: 0.1,
    weights: [0.7, 0.15, 0.15],
  },
];
EXERCISES.push(
  ...[
    {
      source: "hold",
      id: "guided-hold",
      title: "Hold a note with support",
      seconds: 5,
    },
    {
      source: "small",
      id: "guided-small",
      title: "Two notes with support",
      seconds: 2.5,
    },
    {
      source: "three",
      id: "guided-three",
      title: "Three notes with support",
      seconds: 2,
    },
    {
      source: "melody",
      id: "guided-melody",
      title: "Melody with support",
      seconds: 1.5,
    },
  ].map(({ source, id, title, seconds }) => ({
    ...EXERCISES.find((e) => e.id === source)!,
    id,
    title,
    seconds,
    accompanied: true,
    pattern: source,
    level: "With support",
    description:
      source === "hold"
        ? "Settle into one note with support."
        : source === "small"
          ? "Follow the support notes."
          : source === "three"
            ? "Sing three notes at a relaxed pace."
            : "Follow a whole melody with your voice.",
    instruction:
      "Sing along as the notes reach the line. Use headphones to keep the support sound out of the microphone.",
  })),
);
export const RANGE_PRESETS = [
  { name: "Low", low: 48, high: 60 },
  { name: "Middle", low: 55, high: 67 },
  { name: "High", low: 60, high: 72 },
];
export const DEFAULT_RANGE = { low: 55, high: 67 };
export const midiToHz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);
export const hzToMidi = (hz: number) => 69 + 12 * Math.log2(hz / 440);
export const centsBetween = (hz: number, midi: number) =>
  1200 * Math.log2(hz / midiToHz(midi));
export function noteName(midi: number) {
  const n = Math.round(midi);
  return (
    ["C", "C♯", "D", "D♯", "E", "F", "F♯", "G", "G♯", "A", "B♭", "B"][
      ((n % 12) + 12) % 12
    ] +
    (Math.floor(n / 12) - 1)
  );
}
export function makeTargets(exercise: Exercise, range: VoiceRange): Target[] {
  const span = Math.max(...exercise.offsets) - Math.min(...exercise.offsets);
  if (
    !Number.isInteger(range.low) ||
    !Number.isInteger(range.high) ||
    range.low < 36 ||
    range.high > 84 ||
    range.high - range.low < span
  )
    throw new Error("Your range must cover the exercise’s interval.");
  const root =
    Math.floor((range.low + range.high - span) / 2) -
    Math.min(...exercise.offsets);
  return exercise.offsets.map((offset, i) => ({
    midi: root + offset,
    start: i * exercise.seconds,
    duration: exercise.seconds,
  }));
}
export const durationOf = (targets: Target[]) =>
  targets.at(-1)!.start + targets.at(-1)!.duration;
export const targetAt = (targets: Target[], time: number) =>
  // Subtracting a scheduled start can leave an onset a few ulps early.
  targets.find(
    (t) => time + 1e-8 >= t.start && time < t.start + t.duration - 1e-8,
  );

export function exerciseFitsRange(
  exercise: Exercise,
  range: VoiceRange,
): boolean {
  const span = Math.max(...exercise.offsets) - Math.min(...exercise.offsets);
  return (
    Number.isInteger(range.low) &&
    Number.isInteger(range.high) &&
    range.low >= 36 &&
    range.high <= 84 &&
    range.high - range.low >= span
  );
}
