import {
  DEFAULT_RANGE,
  EXERCISES,
  durationOf,
  midiToHz,
  noteName,
  targetAt,
} from "./exercises";
import type { Target } from "./exercises";
import {
  comparisonKey,
  FRAME_SECONDS,
  SCORING_VERSION,
  scoreAttempt,
} from "./scoring";
import type { PitchFrame } from "./scoring";
import { makeTargets } from "./exercises";
import { encodeWav } from "./recording";
import type { Attempt } from "./storage";

export const DEMO_SCENARIOS = {
  finding: "Finder ind på tonen",
  clean: "Synger rent og stabilt",
  flat: "Synger for lavt",
  unstable: "Holder en ustabil tone",
  dropout: "Mister en tone",
};
export type DemoScenario = keyof typeof DEMO_SCENARIOS;
/** Deterministic example input, never a microphone measurement or saved attempt. */
export function demoFrames(
  targets: Target[],
  scenario: DemoScenario,
  improvement = 1,
): PitchFrame[] {
  return Array.from(
    { length: Math.ceil(durationOf(targets) / FRAME_SECONDS) },
    (_, i) => {
      const time = i * FRAME_SECONDS,
        target = targetAt(targets, time)!;
      const age = time - target.start;
      const wobble = Math.sin(time * Math.PI * 9);
      const cents =
        scenario === "clean"
          ? 2 * wobble
          : scenario === "flat"
            ? -65 + 3 * wobble
            : scenario === "unstable"
              ? 45 * wobble
              : scenario === "finding"
                ? (-85 * Math.exp(-age * 5) + 7 + 7 * wobble) * improvement
                : 4 * wobble;
      const missing =
        scenario === "dropout" &&
        time >= durationOf(targets) * 0.6 &&
        time < durationOf(targets) * 0.82;
      return { time, hz: missing ? null : midiToHz(target.midi + cents / 100) };
    },
  );
}
export function demoHistory(): Attempt[] {
  const today = new Date();
  today.setUTCHours(12, 0, 0, 0);
  return EXERCISES.flatMap((exercise) => {
    const targets = makeTargets(exercise, DEFAULT_RANGE);
    return Array.from({ length: 12 }, (_, i) => ({
      id: `demo-${exercise.id}-${i}`,
      date: new Date(today.getTime() - (11 - i) * 86400000).toISOString(),
      exerciseId: exercise.id,
      key: comparisonKey(exercise, targets),
      notes: targets.map((t) => noteName(t.midi)).join(" → "),
      version: SCORING_VERSION,
      metrics: scoreAttempt(
        exercise,
        targets,
        demoFrames(targets, "finding", 2.8 - i * 0.2),
      ),
    }));
  });
}
/** A clearly synthetic, harmonic 'ah' for the demo's temporary replay. */
export function demoVoice(
  frames: PitchFrame[],
  duration: number,
  rate = 24000,
): Float32Array {
  let phase = 0;
  return Float32Array.from({ length: Math.round(duration * rate) }, (_, i) => {
    const time = i / rate,
      hz = frames[Math.floor(time / FRAME_SECONDS)]?.hz;
    if (!hz) return 0;
    phase += (2 * Math.PI * hz) / rate;
    const age = time % FRAME_SECONDS;
    const index = Math.floor(time / FRAME_SECONDS);
    const fadeIn = frames[index - 1]?.hz ? 1 : Math.min(1, age / 0.012);
    const fadeOut = frames[index + 1]?.hz
      ? 1
      : Math.min(1, (FRAME_SECONDS - age) / 0.012);
    let value = 0;
    for (let h = 1; h <= 8; h++)
      value +=
        Math.sin(phase * h) *
        (h === 1 ? 0.8 : Math.exp(-(((hz * h - 900) / 700) ** 2)) / h);
    return value * 0.17 * fadeIn * fadeOut;
  });
}
export const demoRecording = (frames: PitchFrame[], duration: number) =>
  encodeWav([demoVoice(frames, duration)], 24000);
