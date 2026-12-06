import { useEffect, useState } from "react";
import { AudioEngine, audioError } from "../core/audio";
import { durationOf, makeTargets, noteName } from "../core/exercises";
import type { Exercise, VoiceRange } from "../core/exercises";
import { comparisonKey, scoreAttempt, SCORING_VERSION } from "../core/scoring";
import type { Metrics, PitchFrame } from "../core/scoring";
import { saveAttempt } from "../core/storage";
export type Phase =
  | "intro"
  | "reference"
  | "ready"
  | "permission"
  | "countdown"
  | "singing"
  | "result";
export function usePractice(
  exercise: Exercise,
  range: VoiceRange,
  onSaved: () => void,
) {
  const [engine] = useState(() => new AudioEngine());
  const [phase, setPhase] = useState<Phase>("intro"),
    [time, setTime] = useState(0),
    [frames, setFrames] = useState<PitchFrame[]>([]),
    [count, setCount] = useState(3),
    [result, setResult] = useState<Metrics | null>(null),
    [error, setError] = useState(""),
    [saveWarning, setSaveWarning] = useState("");
  const targets = makeTargets(exercise, range),
    key = comparisonKey(exercise, targets);
  const busy = ["reference", "permission", "countdown", "singing"].includes(
    phase,
  );
  useEffect(() => () => engine.close(), [engine]);
  useEffect(() => {
    const hidden = () => {
      if (document.hidden && busy) {
        engine.stop();
        setPhase("intro");
        setFrames([]);
        setTime(0);
        setError(
          "Forsøget blev afbrudt, fordi appen kom i baggrunden. Det blev ikke gemt.",
        );
      }
    };
    document.addEventListener("visibilitychange", hidden);
    return () => document.removeEventListener("visibilitychange", hidden);
  }, [busy, engine]);
  function reset() {
    engine.stop();
    setPhase("intro");
    setTime(0);
    setFrames([]);
    setResult(null);
    setError("");
    setSaveWarning("");
  }
  function fail(message: string) {
    engine.stop();
    setError(message);
    setPhase("intro");
    setTime(0);
  }
  async function listen() {
    setError("");
    setResult(null);
    setFrames([]);
    setTime(0);
    setPhase("reference");
    try {
      await engine.reference(
        targets,
        setTime,
        () => {
          setPhase("ready");
          setTime(0);
        },
        fail,
      );
    } catch (e) {
      fail(audioError(e));
    }
  }
  async function sing() {
    setError("");
    setFrames([]);
    setTime(0);
    setPhase("permission");
    try {
      await engine.sing(
        targets,
        (n) => {
          setCount(n);
          setPhase(n ? "countdown" : "singing");
        },
        (f) => {
          setTime(f.time);
          setFrames((previous) => [...previous, f]);
        },
        (all) => {
          const metrics = scoreAttempt(exercise, targets, all);
          setFrames(all);
          setResult(metrics);
          setTime(durationOf(targets));
          setPhase("result");
          try {
            saveAttempt({
              id: crypto.randomUUID(),
              date: new Date().toISOString(),
              exerciseId: exercise.id,
              key,
              notes: targets.map((t) => noteName(t.midi)).join(" → "),
              version: SCORING_VERSION,
              metrics,
            });
            onSaved();
          } catch (e) {
            setSaveWarning((e as Error).message);
          }
        },
        fail,
      );
    } catch (e) {
      fail(audioError(e));
    }
  }
  return {
    phase,
    time,
    frames,
    count,
    result,
    error,
    saveWarning,
    targets,
    key,
    busy,
    reset,
    listen,
    sing,
  };
}
