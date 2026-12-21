import { fetchKey, strike, type Key } from "../core/grand";
import { pianoSample } from "../core/piano";
import { loadVolume } from "../core/audioSettings";
import { playSine } from "../core/sine";
import type { Passage } from "./plan";

// A short wooden tap marks the release, never another pitched downbeat.
function releaseBuffer(ctx: BaseAudioContext) {
  const b = ctx.createBuffer(
    1,
    Math.ceil(ctx.sampleRate * 0.06),
    ctx.sampleRate,
  );
  const x = b.getChannelData(0);
  for (let i = 0; i < x.length; i++) {
    const t = i / ctx.sampleRate;
    x[i] =
      0.14 *
      Math.min(1, t / 0.001) *
      Math.exp(-t * 95) *
      (Math.sin(Math.PI * 2 * 815 * t) +
        0.4 * Math.sin(Math.PI * 2 * 1247 * t));
  }
  return b;
}

export async function preparePyramids(ctx: AudioContext, music: Passage) {
  const keys = new Map<string, Key>();
  const files = [
    ...new Set(
      [...music.piano, ...music.chords].map((t) => pianoSample(t.midi).file),
    ),
  ];
  const load = async () => {
    while (files.length && ctx.state !== "closed") {
      const file = files.shift()!;
      keys.set(file, await fetchKey(ctx, file));
    }
  };
  try {
    await Promise.all([load(), load(), load()]);
  } catch {
    throw new Error(
      "Could not load the piano. Open Pitch Story online once and try again.",
    );
  }
  const cue = releaseBuffer(ctx);
  return (start: number) => {
    const output = ctx.createGain();
    output.gain.value = loadVolume();
    output.connect(ctx.destination);
    // The shared grand has a release tail. Finish that tail by beat four.
    for (const t of music.piano) {
      strike(
        ctx,
        output,
        keys,
        {
          kind: "melody",
          midi: t.midi,
          at: t.start,
          length: t.duration - 0.23,
          level: 1.04,
        },
        start + t.start,
      );
    }
    for (const t of music.chords) {
      strike(
        ctx,
        output,
        keys,
        {
          kind: "chord",
          midi: t.midi,
          at: t.start,
          length: t.duration - 0.65,
          level: t.start === 0 ? 0.57 : 0.39,
        },
        start + t.start,
      );
    }
    for (const at of music.releases) {
      const source = ctx.createBufferSource();
      source.buffer = cue;
      source.connect(output);
      source.onended = () => source.disconnect();
      source.start(start + at);
    }
    playSine(ctx, music.sine, start);
  };
}
