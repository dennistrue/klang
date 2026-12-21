import { noteName, type Target, type VoiceRange } from "../core/exercises";
import type { SupportSound } from "../core/audioSettings";

export const BPM = 80;
export const BEAT = 60 / BPM;
export const BAR = BEAT * 4;
export const HOLD = BEAT * 3;
export const STEPS = 10;
export const LENGTHS = [1, 2, 6, 12] as const;
export const PATTERNS = {
  major: { label: "Major scale", steps: [2, 2, 1, 2] },
  half: { label: "Half steps", steps: [1, 1, 1, 1] },
  whole: { label: "Whole steps", steps: [2, 2, 2, 2] },
  thirds: { label: "Minor thirds", steps: [3, 3, 3, 3] },
  wide: { label: "Major thirds", steps: [4, 4, 4, 4] },
  minor: { label: "Minor scale", steps: [2, 1, 2, 2] },
  pentatonic: { label: "Major pentatonic", steps: [2, 2, 3, 2] },
  alternate: { label: "1 + 3 semitones", steps: [1, 3, 1, 3] },
  mixed: { label: "Mixed intervals", steps: [] },
};
export type Pattern = keyof typeof PATTERNS;
export type Guide = SupportSound | "solo";
export type Options = {
  pattern: Pattern;
  count: (typeof LENGTHS)[number];
  start: number | "auto";
  shift: 1 | 2 | "mixed";
  guide: Guide;
};
export type Pyramid = {
  root: number;
  steps: number[];
  notes: number[];
};
export type Run = {
  options: Options;
  pyramids: Pyramid[];
};

export const pitchName = (midi: number) =>
  noteName(midi).replace("G♯", "A♭").replace("D♯", "E♭").replace("C♯", "D♭");

// Keep accidentals musical in the diatonic exercises (e.g. the last
// original pyramid is F♯, G♯, A♯, B, C♯ and back).
export function inKey(midi: number, root: number, pattern: Pattern) {
  if (!["major", "minor", "pentatonic"].includes(pattern))
    return pitchName(midi);
  const key = root % 12;
  const sharp = pattern === "minor" ? [1, 4, 6, 9, 11] : [2, 4, 6, 7, 9, 11];
  return sharp.includes(key)
    ? noteName(midi).replace("B♭", "A♯")
    : pitchName(midi).replace("F♯", "G♭");
}

const sum = (steps: number[]) => steps.reduce((a, b) => a + b, 0);
export const minSpan = (pattern: Pattern) =>
  pattern === "mixed" ? 5 : sum(PATTERNS[pattern].steps);

// Leave some room for key changes when drawing four fresh intervals. Every
// possible contour can use the same set of roots, even on a narrow voice.
export function rootLimits(pattern: Pattern, range: VoiceRange) {
  const width = range.high - range.low;
  const span =
    pattern === "mixed"
      ? Math.max(5, Math.min(12, Math.ceil(width * 0.75)))
      : minSpan(pattern);
  return { low: range.low, high: range.high - span };
}
export function defaultPattern(range: VoiceRange): Pattern {
  return range.high - range.low >= minSpan("major") ? "major" : "half";
}

// Prefer the recorded G2, or its octave when the singer has a higher range.
// Transpose the whole pattern before turning the sequence at a range edge.
export function firstRoot(options: Options, limits: VoiceRange) {
  const { low, high } = limits;
  if (
    options.start !== "auto" &&
    options.start >= low &&
    options.start <= high &&
    (options.count === 1 ||
      options.shift !== 2 ||
      Math.max(high - options.start, options.start - low) >= 2)
  )
    return options.start;
  const gap = options.shift === "mixed" ? 1 : options.shift;
  const room = Math.min(high - low, gap * (options.count - 1));
  const g = [43, 55, 67, 79].find((key) => key >= low && key + room <= high);
  return g ?? low;
}

const contours: number[][] = [];
for (let a = 1; a <= 4; a++)
  for (let b = 1; b <= 4; b++)
    for (let c = 1; c <= 4; c++)
      for (let d = 1; d <= 4; d++) {
        const steps = [a, b, c, d];
        if (new Set(steps).size > 1) contours.push(steps);
      }

export function makeRun(
  options: Options,
  range: VoiceRange,
  random = Math.random,
  reshuffle?: Run,
): Run {
  const limits = rootLimits(options.pattern, range);
  const room = limits.high - limits.low;
  if (room < 0 || (options.count > 1 && options.shift === 2 && room < 2))
    throw new Error("Not enough room for this pattern and key change.");
  const mixed = options.pattern === "mixed";
  const pool = mixed
    ? contours.filter((s) => sum(s) <= range.high - limits.high)
    : [];
  const pyramids: Pyramid[] = [];
  let root = firstRoot(options, limits);
  let direction = 1;
  const old = reshuffle?.pyramids;
  let previous = old?.[0].steps.join();
  let lastJump = old?.[1] ? Math.abs(old[1].root - old[0].root) : 0;
  for (let i = 0; i < options.count; i++) {
    if (i && room > 0) {
      // Changing key intervals vary independently from the intervals sung
      // inside a pyramid. Never clip a note or shrink the selected contour.
      const choices = [1, 2, 3, 4].filter(
        (n) =>
          (n !== lastJump || room === 1) &&
          (root + n <= limits.high || root - n >= limits.low),
      );
      const jump =
        options.shift === "mixed"
          ? (choices[Math.floor(random() * choices.length)] ?? 1)
          : options.shift;
      if (
        root + direction * jump > limits.high ||
        root + direction * jump < limits.low
      )
        direction *= -1;
      root += direction * jump;
      lastJump = jump;
    }
    const available = mixed ? pool.filter((s) => s.join() !== previous) : [];
    const steps = mixed
      ? available[Math.floor(random() * available.length)]
      : PATTERNS[options.pattern].steps;
    previous = steps.join();
    const up = [root];
    for (const step of steps) up.push(up.at(-1)! + step);
    pyramids.push({ root, steps, notes: [...up, ...up.slice().reverse()] });
  }
  return { options, pyramids };
}

export function lengthLabel(count: number) {
  return count === 1 ? "30 sec" : `${count / 2} min`;
}

export function keySummary({ pyramids }: Run) {
  const roots = pyramids.map((p) => p.root);
  if (roots.length === 1) return `Starts on ${pitchName(roots[0])}`;
  if (new Set(roots).size === 1)
    return `Stays on ${pitchName(roots[0])} to fit your range`;
  if (roots.length === 2) return roots.map(pitchName).join(" → ");
  const turns = roots.findIndex(
    (root, i) =>
      i > 1 && (root - roots[i - 1]) * (roots[i - 1] - roots[i - 2]) < 0,
  );
  return turns >= 0
    ? `${pitchName(roots[0])} · Turns at ${pitchName(roots[turns - 1])} to fit your range`
    : `${pitchName(roots[0])} → ${pitchName(roots.at(-1)!)}`;
}

export type Passage = {
  targets: Target[];
  piano: Target[];
  chords: Target[];
  sine: Target[];
  releases: number[];
  duration: number;
};

function chord(root: number, start: number, duration: number, minor: boolean) {
  // The cue is one octave above the voice in the original. Drop the
  // voicing an octave for high registers to stay on sampled piano keys.
  const base = root <= 65 ? root + 12 : root > 77 ? root - 12 : root;
  return [0, minor ? 3 : 4, 7].map((n) => ({
    midi: base + n,
    start,
    duration,
  }));
}

// The whole run has ONE count-in. Capture windows cover only beats 1–3.
// Resume also gets a count-in, with a cue for the first unfinished note.
export function passage(run: Run, preview: boolean, from = 0): Passage {
  const { pyramids, options } = run;
  const minor = options.pattern === "minor";
  const guide = preview && options.guide === "solo" ? "piano" : options.guide;
  const first = pyramids[Math.floor(from / STEPS)];
  const chords = chord(first.root, 0, 2.4, minor);
  const notes = pyramids.flatMap((p) => p.notes).slice(from);
  const targets = notes.map((midi, i) => ({
    midi,
    start: BAR * (i + 1),
    duration: HOLD,
  }));
  const piano: Target[] = [],
    sine: Target[] = [];
  const releases = [HOLD];
  if (from % STEPS || guide === "solo")
    piano.push({ midi: notes[0], start: HOLD + 0.08, duration: 0.51 });
  targets.forEach((target, i) => {
    const next = targets[i + 1];
    const release = target.start + HOLD;
    releases.push(release);
    if (guide === "solo") {
      // One short cue during the rest. The piano is silent while singing.
      if (next)
        piano.push({ midi: next.midi, start: release + 0.08, duration: 0.51 });
    } else {
      (guide === "sine" ? sine : piano).push(target);
      if (next && (from + i + 1) % STEPS === 0)
        chords.push(...chord(next.midi, target.start + 2 * BEAT, 1.3, minor));
    }
  });
  return {
    targets,
    piano,
    sine,
    chords,
    releases,
    duration: (notes.length + 1) * BAR + 0.3,
  };
}

export type Track = {
  music: Passage;
  from: number;
  preview: boolean;
  inputMs: number;
};

export function position(track: Track, time: number) {
  const { music, from } = track;
  const intro = time < BAR;
  const beat = time < 0 ? -1 : Math.min(3, Math.floor((time % BAR) / BEAT));
  const index = Math.max(
    0,
    Math.min(music.targets.length - 1, Math.floor(time / BAR) - 1),
  );
  const current = music.targets[index];
  const next = music.targets[index + 1];
  const release = time >= current.start + HOLD;
  return {
    intro,
    beat: release ? 3 : beat,
    index,
    absolute: index + from,
    current,
    next,
    release,
  };
}
