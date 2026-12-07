import { useEffect, useState } from "react";
import { AudioEngine, audioError } from "../core/audio";
import { durationOf, noteName } from "../core/exercises";
import type { Exercise, Target } from "../core/exercises";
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
  targets: Target[],
  onSaved: () => void,
) {
  const [engine] = useState(() => new AudioEngine());
  const [phase, setPhase] = useState<Phase>("intro"),
    [time, setTime] = useState(0),
    [frames, setFrames] = useState<PitchFrame[]>([]),
    [count, setCount] = useState(3),
    [result, setResult] = useState<Metrics | null>(null),
    [error, setError] = useState(""),
    [saveWarning, setSaveWarning] = useState(""),
    [recording, setRecording] = useState<Blob | null>(null),
    [replaying, setReplaying] = useState(false),
    [replayTime, setReplayTime] = useState(0);
  const key = comparisonKey(exercise, targets);
  const busy = ["reference", "permission", "countdown", "singing"].includes(
    phase,
  );
  useEffect(() => () => engine.close(), [engine]);
  useEffect(() => {
    const hidden = () => {
      if (document.hidden && (busy || replaying)) {
        engine.stop();
        setReplaying(false);
        if (replaying) return;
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
  }, [busy, replaying, engine]);
  function reset() {
    engine.stop();
    setReplaying(false);
    setRecording(null);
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
    setTime(-1.2);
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
    setRecording(null);
    setTime(-3);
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
        (all, audio) => {
          setRecording(audio);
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
        setTime,
      );
    } catch (e) {
      fail(audioError(e));
    }
  }
  async function replay() {
    if (replaying) {
      engine.stop();
      setReplaying(false);
      return;
    }
    if (!recording) return;
    setError("");
    setReplayTime(0);
    setReplaying(true);
    const replayFailed = (message: string) => {
      engine.stop();
      setReplaying(false);
      setError(message);
    };
    try {
      await engine.replay(
        recording,
        setReplayTime,
        () => setReplaying(false),
        replayFailed,
      );
    } catch (e) {
      replayFailed(audioError(e));
    }
  }
  return {
    recording,
    replaying,
    replayTime,
    replay,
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
