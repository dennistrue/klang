import { loadSupportSound } from "../core/audioSettings";
import { exactHistoryKey, makeEvidence } from "../core/evidence";
import { useEffect, useMemo, useRef, useState } from "react";
import { AudioEngine, audioError } from "../core/audio";
import { durationOf, noteName } from "../core/exercises";
import type { Exercise, Target } from "../core/exercises";
import { comparisonKey, scoreAttempt, SCORING_VERSION } from "../core/scoring";
import type { Metrics, PitchFrame } from "../core/scoring";
import { useMonitoring } from "./useMonitoring";
import { saveAttempt } from "../core/storage";
import { useMicrophone } from "./useMicrophone";
import { useAudioSync } from "./useAudioSync";
import { effectiveSync } from "../core/sync";
import type { PracticeContext } from "../core/practice";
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
  context: PracticeContext,
) {
  const [supportSound, setSupportSound] = useState(loadSupportSound);
  const sound = exercise.accompanied ? supportSound : "piano";
  const completedAttempts = useRef(0);
  const [firstAttempt, setFirstAttempt] = useState(true);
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
  const monitoring = useMonitoring();
  const microphone = useMicrophone(engine);
  const savedSync = useAudioSync();
  const [attemptSync, setAttemptSync] = useState(() =>
    effectiveSync(savedSync),
  );
  const currentSync = ["permission", "countdown", "singing", "result"].includes(
    phase,
  )
    ? attemptSync
    : effectiveSync(savedSync);
  const [attemptMonitoring, setAttemptMonitoring] = useState(
    monitoring.enabled,
  );
  const key = comparisonKey(
    exercise,
    targets,
    ["permission", "countdown", "singing", "result"].includes(phase)
      ? attemptMonitoring
      : monitoring.enabled,
    currentSync,
  );
  const usedMonitoring = [
    "permission",
    "countdown",
    "singing",
    "result",
  ].includes(phase)
    ? attemptMonitoring
    : monitoring.enabled;
  const historyKey = useMemo(
    () =>
      exactHistoryKey({
        key,
        exerciseId: exercise.id,
        version: SCORING_VERSION,
        practice: context,
        monitoring: usedMonitoring,
        sync: currentSync.enabled ? currentSync : undefined,
        evidence: makeEvidence(exercise, targets, [], {
          presentation: "full",
          monitorLevel: usedMonitoring ? monitoring.level : 0,
          reference: "user-controlled",
          sound,
        }),
      }),
    [
      key,
      exercise,
      targets,
      context,
      usedMonitoring,
      sound,
      monitoring.level,
      currentSync,
    ],
  );
  useEffect(() => {
    engine.setMonitoring(monitoring.enabled ? monitoring.level : 0);
  }, [engine, monitoring.enabled, monitoring.level]);
  const busy = ["reference", "permission", "countdown", "singing"].includes(
    phase,
  );
  useEffect(() => {
    if (busy && attemptSync.enabled && !savedSync.enabled) {
      engine.stop();
      setPhase("intro");
      setFrames([]);
      setTime(0);
      setError("The audio setup changed. Check calibration and try again.");
    }
  }, [busy, attemptSync.enabled, savedSync.enabled, engine]);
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
          "This attempt was interrupted because the app went into the background. It was not saved.",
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
        sound,
      );
    } catch (e) {
      fail(audioError(e));
    }
  }
  async function sing() {
    if (exercise.accompanied && !monitoring.headphones) {
      setError(
        "Use headphones and confirm this before singing with accompaniment.",
      );
      return;
    }
    const withMonitoring = monitoring.enabled;
    const sync = effectiveSync(savedSync);
    setAttemptSync(sync);
    setAttemptMonitoring(withMonitoring);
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
          setFrames((previous) => [...previous, f]);
        },
        (all, audio) => {
          const first = completedAttempts.current++ === 0;
          setFirstAttempt(first);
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
              key: comparisonKey(exercise, targets, withMonitoring, sync),
              sync: sync.enabled ? sync : undefined,
              monitoring: withMonitoring,
              notes: targets.map((t) => noteName(t.midi)).join(" → "),
              version: SCORING_VERSION,
              practice: context.level
                ? {
                    ...context,
                    level: { ...context.level, firstAttempt: first },
                  }
                : context,
              evidence: makeEvidence(exercise, targets, all, {
                presentation: "full",
                monitorLevel: withMonitoring ? monitoring.level : 0,
                reference: "user-controlled",
                sound,
              }),
              metrics,
            });
            onSaved();
          } catch (e) {
            setSaveWarning((e as Error).message);
          }
        },
        fail,
        setTime,
        withMonitoring ? monitoring.level : 0,
        { accompanied: exercise.accompanied, sync, sound },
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
    firstAttempt,
    supportSound,
    setSupportSound,
    microphone,
    headphones: monitoring.headphones,
    setHeadphones: monitoring.setHeadphones,
    sync: currentSync,
    monitoring: monitoring.enabled,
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
    historyKey,
    busy,
    reset,
    listen,
    sing,
  };
}
