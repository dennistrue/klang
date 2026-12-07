import { expect, it } from "vitest";
import { demoFrames, demoHistory, demoRecording, demoVoice } from "./demo";
import {
  EXERCISES,
  makeTargets,
  DEFAULT_RANGE,
  durationOf,
  midiToHz,
} from "./exercises";
import { comparisonKey, scoreAttempt } from "./scoring";
import { VoiceDetector } from "./pitch";

it.each(EXERCISES)(
  "demo scenarios produce meaningful scores for $id",
  (exercise) => {
    const targets = makeTargets(exercise, DEFAULT_RANGE);
    const score = (scenario: Parameters<typeof demoFrames>[1]) =>
      scoreAttempt(exercise, targets, demoFrames(targets, scenario));
    const clean = score("clean"),
      flat = score("flat"),
      unstable = score("unstable"),
      dropout = score("dropout");
    expect(clean.score).toBeGreaterThan(95);
    expect(flat.accuracyCents).toBeGreaterThan(60);
    expect(flat.stabilityCents).toBeLessThan(3);
    expect(unstable.stabilityCents).toBeGreaterThan(25);
    expect(dropout.coverage).toBeGreaterThan(0.7);
    expect(dropout.coverage).toBeLessThan(0.85);
    expect(dropout.score).toBeLessThan(clean.score);
    expect(demoFrames(targets, "finding")).toEqual(
      demoFrames(targets, "finding"),
    );
  },
);
it("keeps demo history comparable using real scoring and distinct demo IDs", () => {
  const history = demoHistory();
  expect(history).toHaveLength(EXERCISES.length * 12);
  expect(new Set(history.map((a) => a.id)).size).toBe(EXERCISES.length * 12);
  for (const exercise of EXERCISES) {
    const attempts = history.filter((a) => a.exerciseId === exercise.id);
    const targets = makeTargets(exercise, DEFAULT_RANGE);
    expect(new Set(attempts.map((a) => a.key))).toEqual(
      new Set([comparisonKey(exercise, targets)]),
    );
    expect(attempts.at(-1)!.metrics.score).toBeGreaterThan(
      attempts[0].metrics.score,
    );
  }
});
it("renders demo replay at the illustrated pitch with real gaps and correct WAV duration", async () => {
  const targets = makeTargets(EXERCISES[0], DEFAULT_RANGE),
    duration = durationOf(targets);
  const frames = demoFrames(targets, "dropout"),
    voice = demoVoice(frames, duration);
  expect(voice.length).toBe(24000 * duration);
  const hz = new VoiceDetector().detect(voice.slice(12000, 16096), 24000)!;
  expect(
    Math.abs(1200 * Math.log2(hz / midiToHz(targets[0].midi))),
  ).toBeLessThan(6);
  expect(
    voice
      .slice(
        Math.ceil(24000 * duration * 0.65),
        Math.floor(24000 * duration * 0.8),
      )
      .every((x) => x === 0),
  ).toBe(true);
  const wav = await demoRecording(frames, duration).arrayBuffer();
  expect(wav.byteLength).toBe(44 + voice.length * 2);
  expect(new DataView(wav).getUint32(24, true)).toBe(24000);
});
