import { loadVolume } from "./audioSettings";
import { midiToHz } from "./exercises";
import type { Target } from "./exercises";

export function sineVoice(
  ctx: AudioContext,
  midi: number,
  at: number,
  duration?: number,
) {
  const oscillator = ctx.createOscillator(),
    gain = ctx.createGain();
  oscillator.type = "sine";
  oscillator.frequency.value = midiToHz(midi);
  const start = Math.max(at, ctx.currentTime);
  const volume = 0.12 * loadVolume();
  gain.gain.setValueAtTime(0, start);
  gain.gain.linearRampToValueAtTime(volume, start + 0.012);
  let end: number | undefined;
  if (duration !== undefined) {
    end = start + duration;
    gain.gain.setValueAtTime(volume, end - Math.min(0.035, duration / 2));
    gain.gain.linearRampToValueAtTime(0, end);
  }
  oscillator.connect(gain).connect(ctx.destination);
  oscillator.onended = () => {
    oscillator.disconnect();
    gain.disconnect();
  };
  oscillator.start(start);
  if (end !== undefined) oscillator.stop(end);
  return {
    stop: () => {
      gain.disconnect();
      oscillator.stop();
    },
  };
}

export function playSine(ctx: AudioContext, targets: Target[], base: number) {
  return targets.map((t) => sineVoice(ctx, t.midi, base + t.start, t.duration));
}
