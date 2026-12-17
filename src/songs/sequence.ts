import {
  lineRange,
  shiftBy,
  type Line,
  type Song,
  type Mix,
  type Syllable,
} from "./model";
import type { Target } from "../core/exercises";

export const pickup = 0.14;
export type Note = Syllable & {
  pitch: number;
  at: number;
  until: number;
  order: number;
};
export type Part = {
  line: Line;
  order: number;
  at: number;
  begin: number;
  cue: number;
  end: number;
  notes: Note[];
};
export type Phase = {
  start: number;
  end: number;
  first: number;
  sing: boolean;
  parts: Part[];
  notes: Note[];
  low: number;
  high: number;
};
export type ClipEvent = {
  kind: "music" | "click" | "piano";
  at: number;
  src: string;
  level: number;
  rate: number;
  length?: number;
};
export type Event =
  ClipEvent | { kind: "sine"; at: number; midi: number; length: number };
export type Window = {
  part: Part;
  begin: number;
  duration: number;
  targets: Target[];
};
export type Sequence = {
  song: Song;
  mix: Mix;
  preview: boolean;
  beat: number;
  body: number;
  duration: number;
  events: Event[];
  phases: Phase[];
  windows: Window[];
};
export function sequence(song: Song, mix: Mix, preview = false): Sequence {
  const beat = 60 / song.bpm,
    shift = song.keys[mix.key].shift,
    transpose = shiftBy(song, mix);
  const events: Event[] = [],
    phases: Phase[] = [],
    windows: Window[] = [];
  const groups: { id: number; order: number }[][] = [];
  for (const [order, id] of mix.list.entries()) {
    if (mix.perLine || !order || mix.list[order - 1] + 1 !== id)
      groups.push([]);
    groups.at(-1)!.push({ id, order });
  }
  if (!groups.length) throw Error("Choose a line to play.");
  let t = 0;
  function cell(name: string) {
    events.push({
      kind: "music",
      at: t,
      src: shift + "-" + (song.prefix ?? "") + name,
      level: 1,
      rate: 1,
    });
    t += song.cellBeats?.[name] ?? song.bar;
  }
  for (const [gi, g] of groups.entries()) {
    const range = lineRange(
      song,
      g.map((d) => d.id),
      transpose,
    );
    for (const sing of preview ? [false] : mix.only ? [true] : [false, true]) {
      const start = t,
        notes: Note[] = [],
        parts: Part[] = [];
      if (song.intro && gi === 0 && !sing) cell("intro");
      cell("rev");
      for (const [i, { id, order }] of g.entries()) {
        const line = song.lines[id],
          at = t;
        line.cells.forEach(cell);
        const melody = line.events.map((n) => {
          const pitch = n.m + transpose,
            base = Math.min(78, Math.max(42, Math.round(pitch / 3) * 3));
          const note = {
            ...n,
            at: at + n.t,
            until: at + n.t + n.d,
            pitch,
            order,
          };
          const length = n.d * beat;
          if (sing && mix.guide && mix.sound === "sine")
            events.push({ kind: "sine", at: note.at, midi: pitch, length });
          else if (!sing || mix.guide)
            events.push({
              kind: "piano",
              at: note.at,
              src: "p" + base,
              level:
                (sing ? 0.71 : 1) *
                (length < 0.5 ? 1.035 : length > 1.3 ? 1.05 : 1),
              rate: 2 ** ((pitch - base) / 12),
              length,
            });
          return note;
        });
        const begin = melody[0].at;
        // Show the next words during the breath, never during the preceding note.
        const cue =
          i === 0 ? start : Math.max(notes.at(-1)!.until, begin - 1.25);
        notes.push(...melody);
        if (i + 1 < g.length) line.bridge.forEach(cell);
        const part = { line, order, at, begin, cue, notes: melody, end: t };
        parts.push(part);
        if (sing)
          windows.push({
            part,
            begin: pickup + begin * beat,
            duration: (melody.at(-1)!.until - begin) * beat,
            targets: melody.map((n) => ({
              midi: n.pitch,
              start: (n.at - begin) * beat,
              duration: n.d * beat,
            })),
          });
      }
      const first = notes[0].at;
      for (let q = 1; q <= Math.min(3, song.bar); q++)
        events.push({
          kind: "click",
          at: first - q,
          src: q === 1 ? "count1" : "count0",
          level: sing ? 1.04 : 0.75,
          rate: 1,
        });
      phases.push({ start, end: t, first, ...range, sing, parts, notes });
    }
  }
  const body = t * beat;
  if (!mix.loop) cell("final");
  events.sort((a, b) => a.at - b.at);
  return {
    song,
    mix,
    preview,
    beat,
    phases,
    events,
    windows,
    body,
    duration: pickup + body + (mix.loop ? 0 : 3.45),
  };
}
export function atTime(plan: Sequence, seconds: number) {
  const now = (seconds - pickup) / plan.beat;
  const phase =
    plan.phases.find((p) => p.end > now + 1e-6) ?? plan.phases.at(-1)!;
  const part = phase.parts.find(
    (_, i) => !phase.parts[i + 1] || phase.parts[i + 1].cue > now + 1e-6,
  )!;
  const note = part.notes.find(
    (n) => n.at <= now + 1e-6 && n.until > now + 1e-6,
  );
  const ahead = phase.first - now;
  const count =
    ahead > 1e-6 && ahead <= Math.min(3, plan.song.bar) + 1e-6
      ? Math.ceil(ahead - 1e-6)
      : 0;
  return {
    now,
    phase,
    part,
    note,
    ahead,
    count,
    ended: seconds >= pickup + plan.body - 1e-5,
    rest: seconds === 0,
    seconds,
  };
}
export type SongPosition = ReturnType<typeof atTime>;
export function cyclePosition(plan: Sequence, time: number) {
  const cycle = plan.mix.loop
    ? Math.max(0, Math.floor((time - pickup) / plan.body))
    : 0;
  return { cycle, position: Math.min(plan.duration, time - cycle * plan.body) };
}
