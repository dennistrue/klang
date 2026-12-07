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
    title: "Find en tone",
    description: "Lyt. Syng. Find dit match.",
    instruction:
      "Lyt til tonen, og gengiv den på en behagelig “ah”. Du har lidt tid til at finde ind på tonen.",
    level: "Grundlæggende",
    offsets: [0],
    seconds: 3,
    settle: 0.6,
    weights: [0.85, 0.15, 0],
  },
  {
    id: "hold",
    title: "Hold tonen",
    description: "Giv tonen ro og stabilitet.",
    instruction:
      "Hold en jævn “ah” gennem hele øvelsen. Lad tonehøjden være så stabil som muligt.",
    level: "Grundlæggende",
    offsets: [0],
    seconds: 5,
    settle: 0.4,
    weights: [0.45, 0.55, 0],
  },
  {
    id: "attack",
    title: "Ram tonen direkte",
    description: "En sikker start. Hver gang.",
    instruction:
      "Hør tonen for dig, og ram den fra første lyd. De første 250 ms af din tone vægter særligt højt.",
    level: "Grundlæggende",
    offsets: [0],
    seconds: 2,
    settle: 0,
    weights: [0.4, 0.1, 0.5],
  },
  {
    id: "small",
    title: "Det lille interval",
    description: "To toner. Et lille skridt.",
    instruction:
      "Gengiv de to toner i samme tempo. Følg markøren, når du skifter til næste tone.",
    level: "Let øvet",
    offsets: [0, 2],
    seconds: 1.5,
    settle: 0.15,
    weights: [0.7, 0.15, 0.15],
  },
  {
    id: "large",
    title: "Det store interval",
    description: "Find sikkerhed i springet.",
    instruction:
      "Gengiv springet. Forbered næste tone, og ram den uden at glide op til den.",
    level: "Let øvet",
    offsets: [0, 7],
    seconds: 1.5,
    settle: 0.15,
    weights: [0.65, 0.15, 0.2],
  },
  {
    id: "three",
    title: "Tre toner",
    description: "Bind tonerne sammen.",
    instruction:
      "Gengiv de tre toner i rækkefølge. Syng en ny “ah” på hver tone.",
    level: "Øvet",
    offsets: [0, 4, 7],
    seconds: 1.2,
    settle: 0.12,
    weights: [0.7, 0.15, 0.15],
  },
  {
    id: "melody",
    title: "En lille melodi",
    description: "Fra enkelte toner til musik.",
    instruction:
      "Lyt til hele melodien. Gengiv derefter de fem toner i samme tempo, mens markøren viser vejen.",
    level: "Øvet",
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
      title: "Hold tonen med klaveret",
      seconds: 5,
    },
    {
      source: "small",
      id: "guided-small",
      title: "To toner med klaveret",
      seconds: 2.5,
    },
    {
      source: "three",
      id: "guided-three",
      title: "Tre toner med klaveret",
      seconds: 2,
    },
    {
      source: "melody",
      id: "guided-melody",
      title: "Melodi med klaveret",
      seconds: 1.5,
    },
  ].map(({ source, id, title, seconds }) => ({
    ...EXERCISES.find((e) => e.id === source)!,
    id,
    title,
    seconds,
    accompanied: true,
    pattern: source,
    level: "Med klaverstøtte",
    description:
      source === "hold"
        ? "Find ro på én tone med støtte."
        : source === "small"
          ? "Følg klaveret fra tone til tone."
          : source === "three"
            ? "Syng tre toner i et roligt tempo."
            : "Følg en hel melodi med stemmen.",
    instruction:
      "Følg klaveret med stemmen, når tonerne når linjen. Brug hovedtelefoner; klaveret spiller med hele vejen.",
  })),
);
export const RANGE_PRESETS = [
  { name: "Dybt", low: 48, high: 60 },
  { name: "Mellem", low: 55, high: 67 },
  { name: "Lyst", low: 60, high: 72 },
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
    throw new Error("Registeret skal kunne rumme øvelsens interval.");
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
  targets.find((t) => time >= t.start && time < t.start + t.duration);
