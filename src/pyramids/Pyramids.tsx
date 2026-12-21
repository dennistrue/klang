import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { AudioEngine, audioError } from "../core/audio";
import { loadSupportSound } from "../core/audioSettings";
import type { VoiceRange } from "../core/exercises";
import { encodeWav } from "../core/recording";
import type { PitchFrame } from "../core/scoring";
import { setSurface } from "../core/surface";
import { effectiveSync } from "../core/sync";
import { useMonitoring } from "../hooks/useMonitoring";
import {
  BAR,
  STEPS,
  defaultPattern,
  firstRoot,
  makeRun,
  minSpan,
  passage,
  pitchName,
  rootLimits,
  type Options,
  type Run,
  type Track,
} from "./plan";
import {
  markNote,
  result,
  savePyramid,
  type Mark,
  type Result,
} from "./progress";
import { Progress, Review } from "./Review";
import { Setup, SetupHeader } from "./Setup";
import { preparePyramids } from "./sound";
import { Stage, type PlayState } from "./Stage";
import "./pyramids.css";

function initialRun(range: VoiceRange) {
  const pattern = defaultPattern(range);
  if (range.high - range.low < minSpan(pattern)) return null;
  return makeRun(
    { pattern, count: 2, start: "auto", shift: 1, guide: loadSupportSound() },
    range,
  );
}
export default function Pyramids({
  range,
  page,
}: {
  range: VoiceRange;
  page?: string;
}) {
  const [run, setRun] = useState(() => initialRun(range));
  if (page === "progress")
    return (
      <Progress
        range={range}
        onSelect={(r) => {
          setRun(r);
          window.location.hash = "pyramids";
        }}
      />
    );
  if (!run)
    return (
      <main className="pyr-paper">
        <SetupHeader />
        <h1>Pyramids</h1>
        <p className="pyr-instruction">
          Five rising notes need at least four semitones. Your current range is{" "}
          {pitchName(range.low)}–{pitchName(range.high)}.
        </p>
        <a className="primary" href="#registertest/path">
          Find your range
        </a>
      </main>
    );
  function change(patch: Partial<Options>) {
    if (!run) return;
    if (
      Object.entries(patch).every(
        ([key, v]) => run.options[key as keyof Options] === v,
      )
    )
      return;
    if (patch.guide) {
      setRun({ ...run, options: { ...run.options, guide: patch.guide } });
      return;
    }
    const next = { ...run.options, ...patch };
    const limits = rootLimits(next.pattern, range);
    if (limits.high - limits.low < 2) next.shift = 1;
    if (next.start !== "auto" && firstRoot(next, limits) !== next.start)
      next.start = "auto";
    setRun(makeRun(next, range));
  }
  return <Practice run={run} range={range} change={change} select={setRun} />;
}

function emptyTake() {
  return {
    rows: [] as Result[],
    notes: [] as Mark[],
    clips: new Map<string, Blob>(),
    pcm: [] as Float32Array[],
    rate: 0,
    sync: "",
    monitoring: false,
  };
}

function Practice({
  run,
  range,
  change,
  select,
}: {
  run: Run;
  range: VoiceRange;
  change: (patch: Partial<Options>) => void;
  select: (run: Run) => void;
}) {
  const [audio] = useState(() => new AudioEngine());
  const monitoring = useMonitoring();
  const [mode, setMode] = useState<PlayState | "setup" | "review">("setup");
  const [track, setTrack] = useState<Track | null>(null);
  const [time, setTime] = useState(0);
  const [error, setError] = useState("");
  const [warning, setWarning] = useState("");
  const frames = useRef<PitchFrame[]>([]);
  const take = useRef(emptyTake());
  const previewStep = useRef(0);

  const active = mode !== "setup" && mode !== "review";
  useLayoutEffect(() => {
    window.scrollTo(0, 0);
    if (!active) return;
    setSurface("#211c2b");
    return () => setSurface();
  }, [active, mode === "review"]);
  useEffect(() => () => audio.close(), [audio]);
  // Keep the visual count-in available through a hands-free six-minute run.
  // Backgrounding or pausing releases the lock even if acquisition was slow.
  useEffect(() => {
    if (mode !== "running" || !navigator.wakeLock) return;
    let active = true,
      lock: WakeLockSentinel | undefined;
    void navigator.wakeLock
      .request("screen")
      .then((value) => {
        if (!active) return value.release();
        lock = value;
      })
      .catch(() => {}); // Optional, e.g. unavailable in Low Power Mode.
    return () => {
      active = false;
      void lock?.release().catch(() => {});
    };
  }, [mode]);

  function finish() {
    audio.stop();
    setTrack(null);
    setMode(take.current.rows.length ? "review" : "setup");
  }
  function exit() {
    audio.stop();
    take.current = emptyTake();
    frames.current = [];
    setTrack(null);
    setMode("setup");
  }
  function pause(message = "") {
    audio.stop();
    if (take.current.rows.length === run.pyramids.length) {
      finish();
      return;
    }
    setError(message);
    setMode("paused");
  }

  useEffect(() => {
    if (mode !== "running" && mode !== "loading") return;
    const hidden = () => {
      if (document.hidden) pause();
    };
    const hide = () => pause();
    document.addEventListener("visibilitychange", hidden);
    window.addEventListener("pagehide", hide);
    return () => {
      document.removeEventListener("visibilitychange", hidden);
      window.removeEventListener("pagehide", hide);
    };
  }, [mode]);

  function play(preview: boolean, continuing = false) {
    if (!continuing) {
      take.current = emptyTake();
      previewStep.current = 0;
      setWarning("");
    }
    const t = take.current;
    const sync = effectiveSync();
    // Never combine notes measured with different audio settings in one score.
    if (
      t.notes.length &&
      (sync.id !== t.sync || monitoring.enabled !== t.monitoring)
    ) {
      t.notes = [];
      t.pcm = [];
      t.rate = 0;
    }
    t.sync = sync.id;
    t.monitoring = monitoring.enabled;
    const from = preview
      ? previewStep.current
      : t.rows.length * STEPS + t.notes.length;
    const music = passage(run, preview, from);
    const inputMs = preview ? 0 : sync.inputMs;
    setTrack({ music, from, preview, inputMs });
    setTime(0);
    setError("");
    setMode("loading");
    frames.current = [];
    const fail = (message: string) => pause(message);
    let started = false;
    void audio
      .perform(
        music,
        (ctx) => preparePyramids(ctx, music),
        {
          position: (elapsed) => {
            if (!started) {
              started = true;
              setMode("running");
            }
            if (preview)
              previewStep.current =
                from +
                Math.max(
                  0,
                  Math.min(
                    music.targets.length - 1,
                    Math.floor(elapsed / BAR) - 1,
                  ),
                );
            setTime(elapsed);
          },
          frame: (frame) => {
            frames.current.push(frame);
            if (frames.current.length > 80) frames.current.shift();
          },
          result: (i, frames, pcm, rate) => {
            t.notes.push(markNote(music.targets[i].midi, frames));
            if (!t.rate) t.rate = rate;
            if (t.rate !== rate) t.rate = -1;
            t.pcm.push(
              ...pcm,
              new Float32Array(
                Math.round((BAR - music.targets[i].duration) * rate),
              ),
            );
            if (t.notes.length < STEPS) return;
            const row = result(run, t.notes, t.sync, t.monitoring);
            t.rows.push(row);
            const issue = savePyramid(row);
            if (issue) setWarning(issue);
            if (t.rate > 0) t.clips.set(row.id, encodeWav(t.pcm, t.rate));
            t.notes = [];
            t.pcm = [];
            t.rate = 0;
          },
          done: finish,
          fail,
        },
        {
          preview,
          sync,
          monitorLevel: monitoring.enabled ? monitoring.level : 0,
        },
      )
      .catch((e) => fail(audioError(e)));
  }
  if (mode === "review")
    return (
      <Review
        rows={take.current.rows}
        clips={take.current.clips}
        warning={warning}
        onRetry={() => play(false)}
        onBack={exit}
        onSelect={(r) => {
          exit();
          select(r);
        }}
      />
    );
  if (mode === "setup" || !track)
    return (
      <Setup
        run={run}
        range={range}
        change={change}
        shuffle={() => select(makeRun(run.options, range, Math.random, run))}
        start={play}
      />
    );
  return (
    <Stage
      run={run}
      track={track}
      state={mode}
      time={time}
      frames={frames.current}
      warning={warning}
      error={error}
      completed={take.current.rows.length}
      pause={() => pause()}
      resume={() => play(track.preview, true)}
      exit={exit}
      finish={finish}
    />
  );
}
