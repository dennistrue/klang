import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ChartNoAxesCombined,
  ChevronDown,
  ChevronRight,
  Headphones,
  Mic,
  Pause,
  Play,
  RepeatMix,
  SlidersHorizontal,
  Songbook,
  Square,
} from "../components/Icons";
import { setSurface } from "../core/surface";
import { brandAsset } from "../components/Brand";
import type { PitchFrame } from "../core/scoring";
import type { VoiceRange } from "../core/exercises";
import {
  catalogue,
  fitKey,
  fits,
  initialMix,
  lineRange,
  linesLabel,
  mixName,
  saveMix,
  shiftBy,
  timeText,
  type Mix,
  type SongFile,
} from "./model";
import { cyclePosition, sequence, type Sequence } from "./sequence";
import {
  configKey,
  readScores,
  sameSeries,
  saveScore,
  type Outcome,
} from "./progress";
import { SongAudio, type Resume } from "./audio";
import { createRoll } from "./roll";
import { LineEditor, RangeChooser, Sheet, Toggle } from "./Choices";
import { Results, selectedLines } from "./SongProgress";

type State = "ready" | "loading" | "playing" | "paused" | "results";
type Run = { plan: Sequence; id: string; resume?: Resume };
function startMix(
  file: SongFile,
  range: VoiceRange,
  initial?: string,
  setup?: string,
) {
  const { song } = file;
  const saved = initialMix(song, range);
  const list = selectedLines(song, initial);
  if (!list) return saved;
  const attempt = readScores().rows.find(
    (r) => r.song === song.id && encodeURIComponent(configKey(r)) === setup,
  );
  if (!attempt) return fitKey(song, { ...saved, list }, range);
  const { key, octave, only, guide, perLine } = attempt;
  return {
    list,
    key,
    octave,
    only,
    guide,
    perLine,
    loop: false,
  };
}
export function SongPlayer({
  file,
  range,
  initial,
  setup,
}: {
  file: SongFile;
  range: VoiceRange;
  initial?: string;
  setup?: string;
}) {
  const { song } = file;
  const [audio] = useState(() => new SongAudio());
  const [previewMelody, setPreviewMelody] = useState(true);
  const [mix, setMix] = useState(() => startMix(file, range, initial, setup));
  const normal = useMemo(() => sequence(song, mix), [song, mix]);
  const [run, setRun] = useState<Run | null>(null);
  const [mode, setMode] = useState<State>("ready");
  const showingResults = mode === "results";
  useLayoutEffect(() => {
    if (showingResults) return;
    setSurface(catalogue[song.id].base);
    return () => setSurface();
  }, [song.id, showingResults]);
  const [sheet, open] = useState<"lines" | "range" | "about" | null>(null);
  const [error, setError] = useState("");
  const [warning, setWarning] = useState("");
  const [override, allow] = useState("");
  const [pending, setPending] = useState(false);
  const rows = useRef<Outcome[]>([]);
  const frames = useRef<PitchFrame[]>([]);
  const [latest, setLatest] = useState<Outcome | null>(null);
  const [storage, setStorage] = useState(readScores);
  const plan = run?.plan ?? normal;
  const playing = mode === "playing",
    busy = mode === "loading",
    paused = mode === "paused",
    idle = mode === "ready";
  const memoryKey = (m: Mix) => m.key + "-" + m.octave + "-" + m.list.join(".");
  const sectionLink = "#songs/" + song.id + "/history";
  const missingRange = (m: Mix) =>
    !fits(lineRange(song, m.list, shiftBy(song, m)), range) &&
    memoryKey(m) !== override;
  function apply(value: Mix, fromRange = false) {
    const selectionChanged = value.list.join(".") !== mix.list.join(".");
    const next =
      fromRange || !selectionChanged ? value : fitKey(song, value, range);
    if (fromRange) allow(memoryKey(next));
    setMix(next);
    setLatest(null);
    open(null);
    setError("");
    setRun(null);
    if (!saveMix(song, next))
      setError("Your mix is ready, but could not be saved on this device.");
  }
  function finish() {
    audio.stop();
    setRun(null);
    setMode(rows.current.length ? "results" : "ready");
    window.scrollTo(0, 0);
  }
  function pause() {
    if (playing && run) {
      const resume = audio.pause(plan);
      setRun({ ...run, resume });
      setMode("paused");
      frames.current = [];
    } else if (busy) finish();
  }
  const pauseRef = useRef(pause);
  pauseRef.current = pause;
  useEffect(() => {
    const hidden = () => {
      if (document.hidden) pauseRef.current();
    };
    const pageHide = () => pauseRef.current();
    document.addEventListener("visibilitychange", hidden);
    window.addEventListener("pagehide", pageHide);
    return () => {
      audio.stop();
      document.removeEventListener("visibilitychange", hidden);
      window.removeEventListener("pagehide", pageHide);
    };
  }, [audio]);
  function launch(next: Run) {
    frames.current = [];
    setError("");
    setRun(next);
    setMode("loading");
    void audio.play(
      next.plan,
      next.id,
      {
        playing: () => setMode("playing"),
        frame: (f) => {
          if (f.time < (frames.current.at(-1)?.time ?? 0)) frames.current = [];
          frames.current.push(f);
          if (frames.current.length > 18) frames.current.shift();
        },
        line: (line) => {
          if (line.result) {
            try {
              const history = saveScore(line.result);
              line.before = history
                .filter((r) => sameSeries(r, line.result!) && r !== line.result)
                .at(-1);
              setStorage({ rows: history, warning: "" });
            } catch (e) {
              setWarning(
                e instanceof Error ? e.message : "Could not save your score.",
              );
            }
          }
          rows.current.push(line);
          setLatest(line);
        },
        done: finish,
        fail: (m) => {
          setError(m);
          finish();
        },
      },
      next.resume,
    );
  }
  function start(preview: boolean, value = mix, confirmed = false) {
    if (!preview && !confirmed && missingRange(value)) {
      setMode("ready");
      setRun(null);
      setPending(true);
      open("range");
      window.scrollTo(0, 0);
      return;
    }
    rows.current = [];
    setLatest(null);
    setWarning("");
    window.scrollTo(0, 0);
    launch({ plan: sequence(song, value, preview), id: crypto.randomUUID() });
  }
  function retry(line: number) {
    const value = { ...mix, list: [line], loop: false };
    setMix(value);
    const confirmed = memoryKey(mix) === override;
    if (confirmed) allow(memoryKey(value));
    start(false, value, confirmed);
  }
  if (mode === "results")
    return (
      <Results
        song={song}
        outcomes={rows.current}
        warning={error || warning || storage.warning}
        again={() => start(false)}
        edit={() => {
          setMode("ready");
          setLatest(null);
          open("lines");
          window.scrollTo(0, 0);
        }}
        retry={retry}
      />
    );
  const preview = !!run?.plan.preview;
  const subtitle =
    linesLabel(mix.list.length) +
    " · " +
    song.keys[mix.key].title +
    (mix.octave ? " ↑8" : "");
  const alert = error || warning || storage.warning;
  return (
    <main className={"song-stage cover-" + song.id}>
      <div className="song-visuals">
        <header
          className="song-hero"
          style={{
            backgroundImage:
              "url(" +
              brandAsset("art/songs-" + catalogue[song.id].art + ".webp") +
              ")",
          }}
        >
          <div>
            <a href="#songs">
              <ArrowLeft size={18} />
              Songs
            </a>
            {idle ? (
              <a href={sectionLink}>
                <ChartNoAxesCombined size={17} />
                Progress
              </a>
            ) : (
              <span className="mic-indicator">
                {preview || paused ? (
                  "Mic off"
                ) : busy ? (
                  "Connecting…"
                ) : (
                  <>
                    <Mic size={15} />
                    Mic on
                  </>
                )}
              </span>
            )}
          </div>
          <button
            className="song-title"
            disabled={!idle}
            aria-label={"About " + song.name}
            onClick={() => open("about")}
          >
            <h1>{song.name}</h1>
            <span>
              {song.artist} · {song.keys[mix.key].title}
            </span>
          </button>
        </header>
        <Roll
          audio={audio}
          plan={plan}
          mode={mode}
          resume={run?.resume}
          frames={frames}
        />
      </div>
      <div className="song-controls">
        {idle ? (
          <button className="edit-mix" onClick={() => open("lines")}>
            <Songbook size={23} />
            <span>
              <b>{mixName(song, mix.list)}</b>
              <small>{subtitle}</small>
            </span>
            <strong>
              Choose lines <ChevronRight size={17} />
            </strong>
          </button>
        ) : (
          <div className="mix-status" aria-live="polite">
            {busy ? (
              <span>{preview ? "Loading piano…" : "Opening microphone…"}</span>
            ) : preview ? (
              <>
                <span>
                  <b>{paused ? "Preview paused" : "Piano preview"}</b>
                  <small>{subtitle}</small>
                </span>
                <Toggle
                  label="Melody"
                  checked={previewMelody}
                  onChange={() => {
                    audio.setPreviewMelody(!previewMelody);
                    setPreviewMelody(!previewMelody);
                  }}
                />
              </>
            ) : paused ? (
              <span>Paused · Finished lines kept</span>
            ) : latest ? (
              <>
                <span>
                  <small>
                    Line {latest.part.order + 1} · {latest.part.line.section}
                  </small>
                  <b>{latest.part.line.title}</b>
                </span>
                <strong>
                  {latest.result ? latest.result.score + " / 100" : "No voice"}
                </strong>
              </>
            ) : (
              <>
                <span>
                  <b>{mix.guide ? "Piano + melody" : "Piano chords"}</b>
                  <small>{subtitle}</small>
                </span>
                {plan.mix.loop ? <RepeatMix size={22} /> : <Mic size={22} />}
              </>
            )}
          </div>
        )}
        {idle ? (
          <>
            <div className="song-transport">
              <button
                className="song-tool"
                aria-pressed={mix.loop}
                onClick={() => apply({ ...mix, loop: !mix.loop })}
              >
                <RepeatMix size={21} />
                Loop
              </button>
              <button className="song-sub" onClick={() => start(true)}>
                <Play size={17} />
                Preview
              </button>
              <button className="song-main" onClick={() => start(false)}>
                <Mic size={18} />
                Sing &amp; score
              </button>
              <button className="song-tool" onClick={() => open("range")}>
                <SlidersHorizontal size={21} />
                Range
              </button>
            </div>
            <div className="song-lower">
              <label>
                {mix.only ? "Sing only" : "Listen & sing"}
                <ChevronDown size={16} />
                <select
                  aria-label="Practice mode"
                  value={mix.only ? "only" : "both"}
                  onChange={(e) =>
                    apply({ ...mix, only: e.target.value === "only" })
                  }
                >
                  <option value="both">Listen &amp; sing</option>
                  <option value="only">Sing only</option>
                </select>
              </label>
              <Toggle
                label="Melody guide"
                checked={mix.guide}
                onChange={() => apply({ ...mix, guide: !mix.guide })}
              />
            </div>
          </>
        ) : (
          <>
            <div className="running-transport">
              {!busy && (
                <button className="song-sub" onClick={finish}>
                  <Square size={16} />
                  {preview ? "Stop" : "Finish"}
                </button>
              )}
              {busy ? (
                <button className="song-sub" onClick={finish}>
                  Cancel
                </button>
              ) : paused && run ? (
                <button className="song-main" onClick={() => launch(run)}>
                  <Play size={18} />
                  Resume
                </button>
              ) : (
                <button className="song-main" onClick={pause}>
                  <Pause size={18} />
                  Pause
                </button>
              )}
            </div>
            <p className="stage-tip">
              {preview
                ? previewMelody
                  ? "Turn off Melody to hear just the chords."
                  : "Piano chords only. Your mic is off."
                : paused
                  ? "An interrupted line starts again after the count."
                  : "Sing as the notes cross the white line."}
            </p>
          </>
        )}
        {idle && !alert && (
          <p className="stage-hint">
            <Headphones size={14} />
            {mix.guide ? "Piano + melody" : "Piano chords"} · Use headphones
          </p>
        )}
        {alert && (
          <p className="song-alert" role="alert">
            {alert}
          </p>
        )}
      </div>
      {sheet === "lines" && (
        <LineEditor
          song={song}
          mix={mix}
          apply={(value) => apply(value)}
          cancel={() => open(null)}
          rows={storage.rows}
        />
      )}
      {sheet === "range" && (
        <RangeChooser
          song={song}
          mix={mix}
          pending={pending}
          apply={(value) => {
            apply(value, true);
            if (pending) {
              setPending(false);
              start(false, value, true);
            }
          }}
          cancel={() => {
            setPending(false);
            open(null);
          }}
          range={range}
        />
      )}
      {sheet === "about" && (
        <Sheet
          title={song.name}
          cancel={() => open(null)}
          footer={
            <button className="song-main" onClick={() => open(null)}>
              Got it
            </button>
          }
        >
          <div className="song-scroll song-about">
            <p className="song-focus">{catalogue[song.id].focus}</p>
            <p>
              Preview plays the piano without the microphone. Switch Melody off
              to hear the chords alone. This only changes your preview.
            </p>
            <p>
              Sing &amp; score starts with a piano count-in. Melody guide adds
              your vocal line to the chords during your turn. A dot on a note
              means to carry the previous vowel.
            </p>
            <p>
              Choose lines in any order. Tap Only for a whole section. Use +
              Again to repeat a section, or My mix to move a line. Loop repeats
              your selection until you finish.
            </p>
            <p>
              Wear headphones. You’ll see your voice on the white line during
              your turn. Your recordings are never stored. Scores, pitch error
              and coverage stay in Progress.
            </p>
            <p className="song-credits">{file.credits}</p>
          </div>
        </Sheet>
      )}
    </main>
  );
}

function Roll({
  audio,
  plan,
  mode,
  resume,
  frames,
}: {
  audio: SongAudio;
  plan: Sequence;
  mode: State;
  resume?: Resume;
  frames: { current: PitchFrame[] };
}) {
  const canvas = useRef<HTMLCanvasElement>(null),
    progress = useRef<HTMLDivElement>(null);
  const phase = useRef<HTMLSpanElement>(null),
    status = useRef<HTMLSpanElement>(null),
    clock = useRef<HTMLSpanElement>(null),
    ordinal = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    let raf = 0,
      cancelled = false;
    const node = canvas.current!;
    let paint = createRoll(node, plan);
    const setText = (el: HTMLSpanElement, value: string) => {
      if (el.textContent !== value) el.textContent = value;
    };
    const render = () => {
      const time = mode === "playing" ? audio.time() : (resume?.time ?? 0);
      const { position, cycle } = cyclePosition(plan, time);
      const restart =
        resume &&
        plan.windows.length &&
        Math.floor(resume.next / plan.windows.length) === cycle
          ? plan.windows[resume.next % plan.windows.length].begin
          : undefined;
      const { s, status: word } = paint(position, frames.current, restart);
      const label =
        mode === "paused"
          ? "Paused"
          : mode === "loading"
            ? "Getting ready"
            : word;
      setText(phase.current!, s.part.line.section);
      setText(status.current!, label);
      status.current!.style.color = label.startsWith("Too")
        ? "#ffb49a"
        : s.phase.sing
          ? "#8ce9c7"
          : "#ffd291";
      setText(
        ordinal.current!,
        s.part.order + 1 + " / " + plan.mix.list.length,
      );
      setText(clock.current!, timeText(position));
      const description = s.part.line.section + " · " + s.part.line.title;
      if (node.getAttribute("aria-label") !== description)
        node.setAttribute("aria-label", description);
      progress.current!.style.transform =
        "scaleX(" + position / plan.duration + ")";
      progress.current!.style.backgroundColor = s.phase.sing
        ? "#8ce9c7"
        : "#ffd291";
    };
    const update = () => {
      render();
      raf = requestAnimationFrame(update);
    };
    const resize = () => {
      if (!cancelled) {
        paint = createRoll(node, plan);
        render();
      }
    };
    const observer = new ResizeObserver(resize);
    observer.observe(node);
    void document.fonts.ready.then(resize);
    if (mode === "playing") update();
    else render();
    return () => {
      cancelled = true;
      observer.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [audio, plan, mode, resume, frames]);
  return (
    <>
      <div className="roll-status">
        <span ref={phase} />
        <span ref={status} />
        <span ref={ordinal} />
      </div>
      <div className="roll-space">
        <canvas ref={canvas} role="img" aria-label="Target melody" />
      </div>
      <div className="song-meter">
        <span ref={clock}>0:00</span>
        <div>
          <div ref={progress} />
        </div>
        <span>{timeText(plan.duration)}</span>
      </div>
    </>
  );
}
