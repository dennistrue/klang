import { loadSupportSound, type SupportSound } from "../core/audioSettings";
import type { VoiceRange } from "../core/exercises";

export const privateSongs = ["forrest-gump", "no-surprises"] as const;
export type PrivateSongId = (typeof privateSongs)[number];
export const songIds = [
  ...privateSongs,
  "auld-lang-syne",
  "silent-night",
] as const;
export type SongId = (typeof songIds)[number];
export function isSong(value: string): value is SongId {
  return songIds.some((id) => id === value);
}
export const catalogue: Record<
  SongId,
  {
    name: string;
    artist: string;
    lines: number;
    sections: number;
    art: string;
    base: string;
    focus: string;
  }
> = {
  "forrest-gump": {
    name: "Forrest Gump",
    artist: "Frank Ocean",
    lines: 34,
    sections: 7,
    art: "stadium",
    base: "#251e2f",
    focus:
      "Follow the offbeat entrances and keep the last three notes light. The short runs and outro are arranged for one voice.",
  },
  "no-surprises": {
    name: "No Surprises",
    artist: "Radiohead",
    lines: 23,
    sections: 9,
    art: "terraces",
    base: "#11242a",
    focus:
      "Practise the jumps into the chorus and hold the last syllable steady.",
  },
  "auld-lang-syne": {
    name: "Auld Lang Syne",
    artist: "Traditional Scottish",
    lines: 8,
    sections: 2,
    art: "loch",
    base: "#201f30",
    focus:
      "Come in on the upbeat after three clicks. Listen for the opening leap in the verse.",
  },
  "silent-night": {
    name: "Silent Night",
    artist: "Franz Xaver Gruber",
    lines: 6,
    sections: 1,
    art: "winter",
    base: "#211c2b",
    focus: "Carry one vowel over several pitches. Keep the final note steady.",
  },
};
// All chart and scheduled times use beats. Convert to seconds at audio/scoring boundaries.
export type Syllable = {
  t: number;
  d: number;
  m: number;
  w: number;
  s: string;
};
export type Line = {
  id: number;
  section: string;
  title: string;
  words: string[];
  split: number | null;
  cells: string[];
  bridge: string[];
  events: Syllable[];
};
export type Song = {
  id: SongId;
  name: string;
  artist: string;
  version: number;
  bpm: number;
  bar: number;
  // A phrase can end on a half-bar without changing the underlying meter.
  cellBeats?: Record<string, number>;
  intro: boolean;
  prefix?: string;
  keys: { title: string; shift: number }[];
  lines: Line[];
  initial: number[];
};
export type Sample = { samples: number; first: number; mp3?: string };
export type SongFile = {
  song: Song;
  bank: Record<string, Sample>;
  credits: string;
};
export type Mix = {
  list: number[];
  key: number;
  octave: boolean;
  guide: boolean;
  sound?: SupportSound;
  only: boolean;
  perLine: boolean;
  loop: boolean;
};
export const labels = [
  "C",
  "D♭",
  "D",
  "E♭",
  "E",
  "F",
  "G♭",
  "G",
  "A♭",
  "A",
  "B♭",
  "B",
];
export const noteLabel = (midi: number) =>
  labels[midi % 12] + (Math.floor(midi / 12) - 1);
export const timeText = (s: number) =>
  Math.floor(Math.round(s) / 60) +
  ":" +
  String(Math.round(s) % 60).padStart(2, "0");
export const linesLabel = (n: number) => n + (n === 1 ? " line" : " lines");
export function groupsOf(song: Song) {
  const groups = new Map<string, Line[]>();
  for (const line of song.lines) {
    if (!groups.has(line.section)) groups.set(line.section, []);
    groups.get(line.section)!.push(line);
  }
  return [...groups].map(([name, lines]) => ({ name, lines }));
}
export const lineLabel = (song: Song, id: number) => {
  const { section } = song.lines[id];
  return (
    section +
    " · Line " +
    (id - song.lines.findIndex((l) => l.section === section) + 1)
  );
};
export function mixName(song: Song, list: number[]) {
  if (list.length === 1) return lineLabel(song, list[0]);
  if (list.length === song.lines.length && list.every((v, i) => i === v))
    return "All vocal lines";
  const names = new Set(list.map((i) => song.lines[i].section));
  return names.size === 1 ? song.lines[list[0]].section : "My mix";
}
export function lineRange(song: Song, list: number[], shift = 0) {
  const tones = list.flatMap((id) =>
    song.lines[id].events.map((e) => e.m + shift),
  );
  return { low: Math.min(...tones), high: Math.max(...tones) };
}
export const shiftBy = (song: Song, mix: Mix) =>
  song.keys[mix.key].shift + (mix.octave ? 12 : 0);
export const rangeLabel = ({ low, high }: VoiceRange) =>
  noteLabel(low) + "–" + noteLabel(high);
export const fits = (notes: VoiceRange, range: VoiceRange) =>
  notes.low >= range.low && notes.high <= range.high;
export function fitKey(song: Song, mix: Mix, range: VoiceRange) {
  const options = [
    mix,
    ...[false, true].flatMap((octave) =>
      [1, 0, 2].map((key) => ({ ...mix, key, octave })),
    ),
  ];
  // Preserve the current key if it fits. If all options exceed the range,
  // suggest the smallest excursion and still require an explicit choice.
  const cost = (option: Mix) => {
    const { low, high } = lineRange(song, option.list, shiftBy(song, option));
    return (
      Math.max(0, range.low - low) ** 2 + Math.max(0, high - range.high) ** 2
    );
  };
  return options.reduce((best, next) =>
    cost(next) < cost(best) ? next : best,
  );
}
export function initialMix(song: Song, range: VoiceRange): Mix {
  const sound = loadSupportSound();
  const fallback = fitKey(
    song,
    {
      list: song.initial,
      sound,
      key: 1,
      octave: false,
      guide: false,
      only: false,
      perLine: false,
      loop: false,
    },
    range,
  );
  try {
    const c = JSON.parse(
      localStorage.getItem("pitch-story." + song.id + ".mix.v1") || "null",
    );
    if (
      c &&
      Array.isArray(c.list) &&
      c.list.length &&
      c.list.length <= 256 &&
      c.list.every((id: number) => Number.isInteger(id) && song.lines[id]) &&
      Number.isInteger(c.key) &&
      song.keys[c.key] &&
      ["octave", "only", "guide", "perLine", "loop"].every(
        (k) => typeof c[k] === "boolean",
      )
    )
      return { ...c, sound };
  } catch {
    /* Blocked storage does not prevent singing. */
  }
  return fallback;
}
export function saveMix(song: Song, mix: Mix) {
  try {
    localStorage.setItem(
      "pitch-story." + song.id + ".mix.v1",
      JSON.stringify(mix),
    );
    return true;
  } catch {
    return false;
  }
}
