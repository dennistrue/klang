import { pianoSample } from "./piano";
export type PianoNote = {
  kind: "chord" | "melody" | "count";
  at: number;
  midi: number;
  length: number;
  level: number;
};

// Use the same sampled grand as lessons. Several of the close stereo mics
// partly cancel in mono. Align their polarity and keep a little stereo width.
// Trim decoder padding before measuring level and scheduling the hammer.
export function prepareKey(ctx: BaseAudioContext, raw: AudioBuffer) {
  const hz = raw.sampleRate;
  const left = raw.getChannelData(0);
  const right = raw.numberOfChannels > 1 ? raw.getChannelData(1) : left;
  const peakAt = (i: number) => Math.max(Math.abs(left[i]), Math.abs(right[i]));
  let peak = 0;
  for (let i = 0; i < Math.min(hz / 2, raw.length); i++)
    peak = Math.max(peak, peakAt(i));
  if (peak < 0.0001) throw Error("Missing piano attack.");
  let onset = 0;
  while (peakAt(onset) < peak * 0.04) onset++;
  const trim = Math.max(0, onset - Math.round(hz * 0.003));
  const size = Math.min(raw.length - trim, Math.round(hz * 4.5));
  const attack = Math.min(size, Math.round(hz * 0.28));
  let dot = 0;
  for (let i = trim; i < trim + attack; i++) dot += left[i] * right[i];
  const sign = dot < 0 ? -1 : 1;
  const audio = ctx.createBuffer(2, size, hz);
  const l = audio.getChannelData(0),
    r = audio.getChannelData(1);
  let power = 0;
  for (let i = 0; i < size; i++) {
    const a = left[trim + i],
      b = right[trim + i] * sign;
    l[i] = a * 0.74 + b * 0.26;
    r[i] = a * 0.26 + b * 0.74;
    if (i < attack) power += (l[i] * l[i] + r[i] * r[i]) / 2;
  }
  return { audio, gain: 0.115 / Math.sqrt(power / attack) };
}

export type Key = ReturnType<typeof prepareKey>;

export async function fetchKey(ctx: BaseAudioContext, file: string) {
  const res = await fetch(import.meta.env.BASE_URL + "audio/piano/" + file);
  if (!res.ok) throw Error("Missing piano key.");
  return prepareKey(ctx, await ctx.decodeAudioData(await res.arrayBuffer()));
}

export function strike(
  ctx: BaseAudioContext,
  output: AudioNode,
  keys: Map<string, Key>,
  event: PianoNote,
  start: number,
  skip = 0,
) {
  const { file, playbackRate } = pianoSample(event.midi);
  const key = keys.get(file)!;
  // Give the harmony a light pedal tail. Short releases on the melody
  // preserve repeated syllables. Never cut a sample at full amplitude.
  const release =
    event.kind === "count"
      ? 0.21
      : event.kind === "chord"
        ? Math.min(0.68, 0.36 + event.length * 0.32)
        : Math.min(0.26, event.length * 0.52);
  const hold = Math.max(0.035, event.length - 0.03);
  const duration = Math.min(hold + release, key.audio.duration / playbackRate);
  if (skip >= duration - 0.015) return;
  const source = ctx.createBufferSource(),
    env = ctx.createGain();
  source.buffer = key.audio;
  source.playbackRate.value = playbackRate;
  const vol = key.gain * event.level;
  const decay = Math.min(hold, duration - 0.03);
  // Rejoin a sustained sample at the level it would have reached without
  // the pause, even if only its pedal tail is left.
  const floor = 0.00005;
  const rejoin =
    (floor / vol) ** (Math.max(0, skip - decay) / (duration - decay));
  const attack = skip > 0 ? 0.009 : event.kind === "chord" ? 0.006 : 0.003;
  env.gain.setValueAtTime(0, start);
  env.gain.linearRampToValueAtTime(vol * rejoin, start + attack);
  if (decay - skip > attack) env.gain.setValueAtTime(vol, start + decay - skip);
  env.gain.exponentialRampToValueAtTime(floor, start + duration - skip);
  source.connect(env);
  env.connect(output);
  source.onended = () => {
    source.disconnect();
    env.disconnect();
  };
  source.start(start, skip * playbackRate, (duration - skip) * playbackRate);
}
