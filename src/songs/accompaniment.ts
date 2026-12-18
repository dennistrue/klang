import type { Song, SongId } from "./model";

// Onsets share the chart's beat grid. Lengths are seconds at the Web Audio
// boundary, so releases, count-ins and melody can use the same piano player.
export type PianoNote = {
  kind: "chord" | "melody" | "count";
  at: number;
  midi: number;
  length: number;
  level: number;
};

const tonic: Record<SongId, number> = {
  "forrest-gump": 69,
  "no-surprises": 65,
  "auld-lang-syne": 65,
  "silent-night": 63,
};

export function countNote(
  song: Song,
  key: number,
  at: number,
  remaining: number,
): PianoNote {
  return {
    kind: "count",
    midi: tonic[song.id] + song.keys[key].shift,
    at,
    length: remaining === 1 ? 0.19 : 0.14,
    level: remaining === 1 ? 0.64 : 0.49,
  };
}

// A cell is the short piece of harmony attached to a line in the chart.
// Play the same voicing whether the line is isolated, repeated or joined.
// Left and right hands move with the key. Only the vocal guide follows ↑8.
type Play = (
  beat: number,
  hold: number,
  level: number,
  ...notes: number[]
) => void;

function forrest(name: string, beats: number, play: Play) {
  // A major. The offbeat right hand leaves room for the vocal pickups.
  if (name === "intro") {
    play(0, 3.55, 0.58, 38);
    play(0.02, 1.28, 0.36, 57, 61, 66);
    play(1.5, 0.42, 0.29, 61, 64);
    play(2, 1.76, 0.46, 45);
    play(2.04, 1.25, 0.34, 57, 62, 66);
    play(3.5, 0.36, 0.29, 57, 62);
    return;
  }
  if (name === "rev") {
    play(0, 3.88, 0.55, 45);
    play(0.02, 2.45, 0.34, 52, 61, 64);
    play(2, 1.74, 0.32, 52);
    return;
  }
  if (name === "final" || name === "stop") {
    play(0, 3.8, 0.57, 45, 52);
    play(0.05, 3.6, 0.38, 57, 61, 64, 69);
    return;
  }
  const verse = ["vhead", "lean", "mellow", "dusk", "vturn", "vtag"].includes(
    name,
  );
  const bridge = ["wide", "blue", "bhead", "btag", "lift"].includes(name);
  const major = ["bright", "mellow", "wide"].includes(name);
  const minor = ["minor", "dusk", "turn", "vturn", "blue"].includes(name);
  const fourth = major || minor;
  const root = fourth ? 38 : 45;
  const keys = major ? [57, 61, 66] : minor ? [57, 62, 64] : [52, 61, 64];
  const touch = verse ? 0.32 : bridge ? 0.36 : 0.39;
  play(0, 1.89, verse ? 0.52 : 0.59, root);
  play(0.024, bridge ? 1.64 : 1.08, touch, ...keys);
  if (beats === 2) {
    if (!bridge && !name.endsWith("tag")) play(1.52, 0.31, 0.25, 59, 64);
    return;
  }
  if (!verse && !bridge) play(1.51, 0.31, 0.26, keys[1], keys[2]);
  play(2, 1.9, 0.45, root + 7);
  // Let the sung F♯ resolve before introducing the borrowed D minor.
  if (minor) play(2.025, 1.6, touch, 57, 62, 65);
  else if (major) play(2.025, 1.36, touch * 0.89, 57, 62, 66);
  else play(2.025, 1.21, touch * 0.87, 57, 61, 64);
  if (name === "turn" || name === "vturn") play(3.5, 0.34, 0.27, 57, 62);
  else if (name === "pulse" || name === "home") play(3.52, 0.32, 0.24, 59, 64);
}

function surprises(name: string, play: Play) {
  // F major. A soft rocking figure above a sustained left hand.
  if (name === "rev") {
    // Keep the eighth notes moving through the count-in and the links
    // between lines. The last two beats climb through B-flat minor sixth.
    play(0, 1.87, 0.53, 41);
    play(0.025, 1.75, 0.28, 48, 53);
    play(2, 1.85, 0.47, 46);
    play(2.025, 1.54, 0.25, 53);
    const lift = [69, 60, 65, 60, 58, 61, 65, 67];
    for (const [i, midi] of lift.entries())
      play(i / 2, i < 4 ? 0.83 : 0.59, i % 2 ? 0.22 : 0.32, midi);
    return;
  }
  if (name === "final" || name === "settle") {
    play(0, 3.62, 0.53, 41, 48);
    play(0.064, 3.51, 0.35, 57, 60, 65);
    if (name === "settle") play(2.5, 1.22, 0.29, 60, 69);
    return;
  }
  const gm = ["gm", "g1", "g2"].includes(name);
  const c = ["c", "c1", "c2", "c3"].includes(name);
  const dm = name === "dm" || name === "turn";
  const bass = gm ? 43 : c ? 36 : dm ? 38 : 41;
  const walk = name === "walk" || name === "turn";
  play(0, walk ? 2.86 : 3.72, 0.62, bass);
  play(0.04, 1.81, 0.34, bass + 7);
  if (walk) play(3, 0.88, 0.43, name === "walk" ? 40 : 41);
  if (gm) play(2, 1.75, 0.37, 50, 58);
  else if (dm) play(2, 1.69, 0.36, 46, 53);
  else if (c) play(2, 1.65, 0.34, 43, 52);
  else play(2, 1.69, 0.34, 48, 53);
  // Give the three answers in a chorus slightly different cadences.
  let right = [69, 60, 65, 60, 69, 60, 65, 60];
  if (gm) right = [70, 62, 67, 62, 70, 62, 65, 62];
  else if (dm) right = [69, 62, 65, 62, 70, 62, 65, 62];
  else if (name === "c1") right = [67, 64, 60, 55, 64, 60, 62, 64];
  else if (name === "c3") right = [70, 60, 67, 60, 64, 60, 67, 64];
  else if (c) right = [65, 64, 60, 55, 60, 64, 62, 60];
  const forte = name === "intro" ? 0.55 : gm || c ? 0.39 : 0.43;
  for (const [i, midi] of right.entries()) {
    const off = i % 2 !== 0;
    play(
      i / 2 + (off ? 0.014 : 0),
      off ? 0.64 : 0.93,
      forte * (off ? 0.6 : i % 4 === 2 ? 0.82 : 1),
      midi,
    );
  }
}

// Auld Lang Syne in F. The vocal pickup belongs to the previous bar.
const scots: Record<string, number[][]> = {
  f: [[41, 53, 57, 60]],
  f6: [[41, 53, 57, 62]],
  wide: [[46, 53, 57, 62]],
  c: [[36, 52, 55, 58]],
  a: [[45, 53, 60, 65]],
  b: [[46, 53, 58, 62]],
  d: [[38, 53, 57, 60]],
  turn: [
    [36, 53, 57, 60],
    [36, 52, 55, 58],
  ],
  rev: [
    [46, 53, 57, 62],
    [36, 52, 55, 58],
  ],
  final: [[41, 53, 57, 60, 65]],
};

function auld(name: string, play: Play) {
  const halves = scots[name];
  for (const [i, [root, ...notes]] of halves.entries()) {
    const b = i * 2;
    play(b, 4 / halves.length - 0.13, 0.57, root);
    if (name === "final") {
      play(0.06, 3.66, 0.39, ...notes);
    } else if (name === "rev") {
      play(b + 0.028, 1.45, 0.31, ...notes);
    } else {
      play(b + 0.03, 1.08, 0.35, ...notes);
      play(b + 1.5, 0.35, 0.24, ...notes.slice(1));
      if (halves.length === 1) {
        play(2, 1.73, 0.41, root + (name === "a" ? 3 : 7));
        play(2.035, 1.57, 0.33, ...notes);
      }
    }
  }
}

// Silent Night in E♭. The chart counts dotted quarters, one bass note
// followed by two gentle subdivisions under each beat.
const silent: Record<string, number[][]> = {
  rev: [
    [44, 60, 63],
    [46, 56, 62],
  ],
  e: [
    [39, 55, 58],
    [46, 55, 63],
  ],
  a: [
    [36, 55, 63],
    [44, 55, 60],
  ],
  b: [
    [46, 53, 62],
    [41, 56, 62],
  ],
  f: [
    [39, 55, 58],
    [46, 55, 63],
  ],
  g: [
    [44, 51, 60],
    [51, 56, 60],
  ],
  turn: [
    [46, 56, 62],
    [39, 55, 58],
  ],
};
function night(name: string, play: Play) {
  if (name === "final") {
    play(0, 2.63, 0.56, 39, 46);
    play(0.063, 2.6, 0.39, 55, 58, 63);
    return;
  }
  silent[name].forEach(([bass, low, high], i) => {
    play(i, 0.92, i ? 0.47 : 0.55, bass);
    play(i + 1 / 3, 0.61, 0.38, low);
    play(i + 2 / 3, 0.29, 0.34, high);
  });
}

export function pianoCell(
  song: Song,
  key: number,
  name: string,
  at: number,
): PianoNote[] {
  const notes: PianoNote[] = [];
  const beat = 60 / song.bpm,
    beats = song.cellBeats?.[name] ?? song.bar;
  const play: Play = (b, hold, level, ...keys) => {
    keys.forEach((midi, i) => {
      // A slight roll, fixed in milliseconds, keeps a chord's attack soft.
      const offset = i * 0.009;
      const duration = name === "final" ? hold : Math.min(beats - b, hold);
      notes.push({
        kind: "chord",
        at: at + b + offset / beat,
        midi: midi + song.keys[key].shift,
        level,
        length: duration * beat - offset,
      });
    });
  };
  switch (song.id) {
    case "forrest-gump":
      forrest(name, beats, play);
      break;
    case "no-surprises":
      surprises(name, play);
      break;
    case "auld-lang-syne":
      auld(name, play);
      break;
    case "silent-night":
      night(name, play);
      break;
  }
  return notes;
}
