import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  AudioLines,
  Check,
  Headphones,
  MicOff,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
} from "lucide-react";
import {
  DEFAULT_RANGE,
  EXERCISES,
  centsBetween,
  durationOf,
  hzToMidi,
  noteName,
} from "../core/exercises";
import { makeVariants } from "../core/rounds";
import {
  DEMO_SCENARIOS,
  demoFrames,
  demoHistory,
  demoRecording,
  demoVoice,
} from "../core/demo";
import type { DemoScenario } from "../core/demo";
import { scoreAttempt } from "../core/scoring";
import { measureRangeTone } from "../core/range";
import { DemoPlayer } from "../core/demoPlayer";
import { audioError } from "../core/audio";
import { PitchLane } from "./PitchLane";
import { PitchChart } from "./PitchChart";
import { History, fmt } from "./History";

const chapters = [
  "Syng med",
  "Reference",
  "Pitchfeedback",
  "Resultat",
  "Registertest",
  "Udvikling",
];
const titles = [
  "Find tonen, mens den spiller.",
  "Lyt til klaveret først.",
  "Se stemmen finde vej.",
  "Fra sang til en konkret score.",
  "Find et behageligt register.",
  "Se udviklingen over tid.",
];
const descriptions = [
  "I trin 0 fortsætter klavertonen. Her glider en simuleret stemme ind på tonen, i sit eget tempo og uden score.",
  "Den rigtige klaverreference afspilles. Bagefter er referencen stille, mens det samme toneforløb gengives.",
  "Den lyse linje er simuleret sang. Toneblokkene bevæger sig mod den faste linje, præcis som i træningen.",
  "Scoren beregnes med appens rigtige regler ud fra det simulerede toneforløb. Du kan også høre eksemplet igen.",
  "Først måles en dyb, så en lys tone. I rigtig træning vælger du selv behagelige toner og godkender registeret bagefter.",
  "Her kan du skifte øvelse og måling. Kurverne viser opdigtede forsøg, så du kan udforske historikken med det samme.",
];
const lowTarget = [{ midi: 48, start: 0, duration: 4 }],
  highTarget = [{ midi: 72, start: 0, duration: 4 }];
const lowFrames = demoFrames(lowTarget, "clean"),
  highFrames = demoFrames(highTarget, "clean");
const exampleRange = {
  low: measureRangeTone(lowFrames).midi,
  high: measureRangeTone(highFrames).midi,
};

export function Demo() {
  const [player] = useState(() => new DemoPlayer());
  const [exerciseId, setExerciseId] = useState("melody"),
    [variant, setVariant] = useState(0),
    [scenario, setScenario] = useState<DemoScenario>("finding");
  const [stage, setStage] = useState(0),
    [time, setTime] = useState(0),
    [started, setStarted] = useState(false),
    [running, setRunning] = useState(false),
    [complete, setComplete] = useState(false),
    [loading, setLoading] = useState(false),
    [muted, setMuted] = useState(false),
    [error, setError] = useState("");
  const request = useRef(0),
    replay = useRef<HTMLAudioElement>(null);
  const activeChapter = useRef<HTMLButtonElement>(null);
  const [replayUrl, setReplayUrl] = useState("");
  const exercise = EXERCISES.find((e) => e.id === exerciseId)!;
  const variants = useMemo(
    () => makeVariants(exercise, DEFAULT_RANGE),
    [exercise],
  );
  const targets = variants[variant],
    duration = durationOf(targets);
  const frames = useMemo(
    () => demoFrames(targets, scenario),
    [targets, scenario],
  );
  const score = useMemo(
    () => scoreAttempt(exercise, targets, frames),
    [exercise, targets, frames],
  );
  const history = useMemo(demoHistory, []);
  const introTargets = useMemo(
    () => [{ midi: targets[0].midi, start: 0, duration: 7 }],
    [targets],
  );
  const introFrames = useMemo(
    () => demoFrames(introTargets, "finding"),
    [introTargets],
  );
  const lengths = [7, duration + 1.2, duration + 3, 9, 10, 12];
  useEffect(() => {
    if (started) {
      activeChapter.current?.scrollIntoView({
        block: "nearest",
        inline: "center",
      });
      window.scrollTo(0, 0);
    }
  }, [stage, started]);
  useEffect(() => {
    const url = URL.createObjectURL(demoRecording(frames, duration));
    setReplayUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [frames, duration]);
  useEffect(
    () => () => {
      request.current++;
      player.close();
    },
    [player],
  );
  useEffect(() => {
    const hidden = () => {
      if (document.hidden) {
        player.pause();
        replay.current?.pause();
        setRunning(false);
      }
    };
    document.addEventListener("visibilitychange", hidden);
    return () => document.removeEventListener("visibilitychange", hidden);
  }, [player]);
  function pause() {
    player.pause();
    setRunning(false);
  }
  async function go(next: number) {
    const id = ++request.current;
    replay.current?.pause();
    setStage(next);
    setTime(0);
    setStarted(true);
    setRunning(true);
    setComplete(false);
    setLoading(true);
    setError("");
    try {
      await player.play(
        {
          seconds: lengths[next],
          tone: next === 0 ? targets[0].midi : undefined,
          reference:
            next === 1 || (next === 2 && exercise.accompanied)
              ? targets
              : undefined,
          voice:
            next === 2
              ? demoVoice(frames, duration)
              : next === 4
                ? demoVoice(
                    demoFrames(
                      [...lowTarget, { ...highTarget[0], start: 4 }],
                      "clean",
                    ),
                    8,
                  )
                : undefined,
          lead: next === 1 ? 1.2 : next === 2 ? 3 : 0,
        },
        setTime,
        () => {
          if (next < chapters.length - 1) void go(next + 1);
          else {
            setRunning(false);
            setComplete(true);
          }
        },
      );
      if (id === request.current) setLoading(false);
    } catch (e) {
      if (id !== request.current) return;
      player.stop();
      setLoading(false);
      setRunning(false);
      setStarted(false);
      setError(audioError(e));
    }
  }
  function configure(change: () => void) {
    request.current++;
    player.stop();
    replay.current?.pause();
    setStage(1);
    setStarted(false);
    setRunning(false);
    setComplete(false);
    setLoading(false);
    setTime(0);
    setError("");
    change();
  }
  async function toggle() {
    if (!started || complete) return go(complete ? 0 : stage);
    if (running) pause();
    else {
      replay.current?.pause();
      try {
        await player.resume();
        setRunning(true);
      } catch (e) {
        setError(audioError(e));
      }
    }
  }
  const voiceTime = time - 3;
  const visibleFrames = frames.filter((f) => f.time <= voiceTime);
  const introFrame =
    introFrames[Math.min(introFrames.length - 1, Math.floor(time / 0.05))];
  const cents = centsBetween(introFrame.hz!, targets[0].midi);
  const rangeHigh = time >= 4,
    rangeDone = time >= 8;
  const rangeFrames = rangeHigh ? highFrames : lowFrames;
  const rangeTime = rangeDone ? 4 : time % 4;
  return (
    <div className={`demo-shell ${started ? "is-active" : ""}`}>
      <header className="demo-header">
        <a className="brand" href="#oevelser">
          <AudioLines size={25} />
          <span>
            klang<span>.</span>
          </span>
        </a>
        <a href="#oevelser" className="demo-exit">
          <ArrowLeft size={16} /> Afslut demo
        </a>
      </header>
      <main>
        <div className="demo-intro">
          <span className="pill">
            <MicOff size={14} /> DEMO · INGEN MIKROFON
          </span>
          <h1>Se Klang i aktion.</h1>
          <p>
            Tryk afspil, og læn dig tilbage. Rundvisningen tager cirka ét minut.
            Al sang og historik her er simuleret.
          </p>
        </div>
        <nav className="demo-chapters" aria-label="Demoens kapitler">
          {chapters.map((chapter, i) => (
            <button
              key={chapter}
              ref={stage === i ? activeChapter : undefined}
              aria-current={stage === i ? "step" : undefined}
              onClick={() => go(i)}
            >
              <span>{i + 1}</span>
              {chapter}
            </button>
          ))}
        </nav>
        <div className="demo-transport">
          <button
            className="primary"
            onClick={toggle}
            aria-label={
              !started
                ? "Start demo"
                : complete
                  ? "Se demo igen"
                  : running
                    ? "Pause demo"
                    : "Fortsæt demo"
            }
          >
            {running ? (
              <Pause size={18} />
            ) : complete ? (
              <RotateCcw size={18} />
            ) : (
              <Play size={18} />
            )}
            {!started
              ? "Start demo"
              : complete
                ? "Se igen"
                : running
                  ? "Pause"
                  : "Fortsæt"}
          </button>
          <button
            className="icon-button"
            aria-label="Næste kapitel"
            disabled={stage === 5}
            onClick={() => go(stage + 1)}
          >
            <ArrowRight size={20} />
          </button>
          <button
            className="icon-button"
            aria-label={muted ? "Slå demolyden til" : "Slå demolyden fra"}
            aria-pressed={!muted}
            onClick={() => {
              player.setMuted(!muted);
              setMuted(!muted);
            }}
          >
            {muted ? <VolumeX size={20} /> : <Volume2 size={20} />}
          </button>
          <span>
            {loading
              ? "Gør lyden klar …"
              : complete
                ? "Demo færdig"
                : `${stage + 1} / ${chapters.length}`}
          </span>
        </div>
        <div
          className="time-progress demo-progress"
          role="progressbar"
          aria-label="Kapitlets forløb"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round((time / lengths[stage]) * 100)}
        >
          <span style={{ width: `${(time / lengths[stage]) * 100}%` }} />
        </div>
        {error && (
          <div role="alert" className="notice">
            {error}
          </div>
        )}
        <section
          className="demo-panel"
          aria-label={chapters[stage]}
          data-stage={stage}
        >
          <div className="demo-heading">
            <span className="eyebrow">{chapters[stage]} · EKSEMPEL</span>
            <h2>{titles[stage]}</h2>
            <p>
              {exercise.accompanied && (stage === 1 || stage === 2)
                ? "I denne øvelse spiller klaveret også under den simulerede sang. Det er samme forløb som i træning med hovedtelefoner."
                : descriptions[stage]}
            </p>
          </div>
          {stage === 0 && (
            <>
              <div
                className={`follow-tuner ${Math.abs(cents) < 15 ? "on-pitch" : ""}`}
              >
                <div className="follow-notes">
                  <div>
                    <Headphones size={20} />
                    <span>KLAVERET</span>
                    <strong>{noteName(targets[0].midi)}</strong>
                  </div>
                  <div>
                    <AudioLines size={20} />
                    <span>SIMULERET STEMME</span>
                    <strong>
                      {started ? noteName(hzToMidi(introFrame.hz!)) : "—"}
                    </strong>
                  </div>
                </div>
                <div className="tuning-track">
                  <div className="tuning-zone" />
                  <div className="tuning-center" />
                  {started && (
                    <span
                      className="tuning-dot"
                      style={{
                        left: `${50 + Math.max(-100, Math.min(100, cents)) * 0.45}%`,
                      }}
                    />
                  )}
                </div>
                <div className="tuning-labels">
                  <span>For lavt</span>
                  <span>På tonen</span>
                  <span>For højt</span>
                </div>
                <p className="follow-direction">
                  {!started
                    ? "Start demoen for at se stemmen finde tonen"
                    : Math.abs(cents) < 15
                      ? "Der er den. Bliv her lidt."
                      : "Stemmen finder ind på tonen …"}
                </p>
              </div>
              <p className="demo-note">
                Trin 0 har fem toner i dit register og ingen tidsgrænse. Demoen
                går selv videre.
              </p>
            </>
          )}
          {(stage === 1 || stage === 2) && (
            <>
              <div className="training-stage">
                <div className="training-status">
                  {stage === 1 ? (
                    <>
                      <Headphones size={20} /> {exercise.title} ·
                      Klaverreference
                    </>
                  ) : voiceTime < 0 ? (
                    <>
                      <span className="countdown">{Math.ceil(-voiceTime)}</span>{" "}
                      Simuleret sang starter om lidt
                    </>
                  ) : (
                    <>
                      <AudioLines size={20} /> Simuleret stemme ·{" "}
                      {DEMO_SCENARIOS[scenario]}
                    </>
                  )}
                </div>
                <PitchLane
                  targets={targets}
                  frames={stage === 2 ? visibleFrames : []}
                  time={stage === 1 ? time - 1.2 : voiceTime}
                  listening={stage === 1}
                />
                <div className="note-chips">
                  {targets.map((t, i) => (
                    <span key={i}>{noteName(t.midi)}</span>
                  ))}
                </div>
              </div>
              <p className="demo-note">
                Forløb {variant + 1} af 5 · {exercise.title}. I rigtig træning
                kan du gentage hvert forløb.
              </p>
            </>
          )}
          {stage === 3 && (
            <div className="result">
              <div className="score-area">
                <div
                  className="score-ring"
                  style={{
                    background: `conic-gradient(var(--accent) ${score.score * 3.6}deg, var(--line) 0deg)`,
                  }}
                >
                  <div>
                    <strong>{score.score}</strong>
                    <span>af 100 point</span>
                  </div>
                </div>
                <span className="result-badge">
                  Eksempel · {DEMO_SCENARIOS[scenario]}
                </span>
              </div>
              <div className="result-metrics">
                {[
                  ["Præcision", score.accuracyCents, "cents"],
                  ["Stabilitet", score.stabilityCents, "cents"],
                  ["Toneansats", score.onsetCents, "cents"],
                  ["Tonedækning", score.coverage * 100, "%"],
                ].map(([label, value, unit]) => (
                  <div key={label as string}>
                    <span>{label}</span>
                    <strong>
                      {fmt(value as number | null)}
                      <small> {unit}</small>
                    </strong>
                  </div>
                ))}
              </div>
              <p className="metrics-caption">
                Lavere cents er bedre · Højere dækning er bedre
              </p>
              <div className="demo-weights">
                Denne øvelse vægter præcision{" "}
                {Math.round(exercise.weights[0] * 100)} %, stabilitet{" "}
                {Math.round(exercise.weights[1] * 100)} % og ansats{" "}
                {Math.round(exercise.weights[2] * 100)} %.
              </div>
              <div className="recording-player">
                <strong>Hør det simulerede forsøg igen</strong>
                <audio
                  ref={replay}
                  src={replayUrl}
                  controls
                  muted={muted}
                  onPlay={pause}
                  aria-label="Genafspil simuleret sang"
                />
                <p>
                  Syntetisk stemme. Afspilning sætter rundvisningen på pause.
                </p>
              </div>
              <PitchChart
                targets={targets}
                frames={frames}
                time={duration}
                active={false}
              />
              <p className="demo-note">
                <Check size={16} /> Eksemplet gemmes ikke i din historik.
              </p>
            </div>
          )}
          {stage === 4 && (
            <>
              <div className="demo-range-steps">
                <span className={rangeHigh ? "done" : "active"}>
                  1 · Dyb tone
                </span>
                <span
                  className={rangeDone ? "done" : rangeHigh ? "active" : ""}
                >
                  2 · Lys tone
                </span>
              </div>
              <div className="demo-range-reading">
                <span>
                  {rangeDone
                    ? "EKSEMPELREGISTER"
                    : rangeHigh
                      ? "SIMULERET LYS TONE"
                      : "SIMULERET DYB TONE"}
                </span>
                <strong>
                  {rangeDone
                    ? `${noteName(exampleRange.low)}–${noteName(exampleRange.high)}`
                    : noteName(rangeHigh ? 72 : 48)}
                </strong>
                <p>
                  {rangeDone
                    ? "I appen godkender du resultatet, før det bruges."
                    : "En behagelig, stabil tone måles i fire sekunder."}
                </p>
              </div>
              {!rangeDone && (
                <PitchChart
                  targets={rangeHigh ? highTarget : lowTarget}
                  frames={rangeFrames.filter((f) => f.time <= rangeTime)}
                  time={rangeTime}
                  active
                />
              )}
              <p className="demo-note">
                Dit rigtige stemmeregister bliver ikke ændret.
              </p>
            </>
          )}
          {stage === 5 && (
            <>
              <div className="demo-data-note">
                EKSEMPELDATA · 12 opdigtede forsøg pr. øvelse. Kurven er ikke en
                forventning til din fremgang.
              </div>
              <History history={history} initialExercise={exerciseId} />
            </>
          )}
        </section>
        <details className="demo-options">
          <summary>Udforsk andre øvelser og stemmer</summary>
          <div className="demo-option-grid">
            <label>
              Øvelse i demoen
              <select
                value={exerciseId}
                onChange={(e) =>
                  configure(() => {
                    setExerciseId(e.target.value);
                    setVariant(0);
                  })
                }
              >
                {EXERCISES.map((e) => (
                  <option value={e.id} key={e.id}>
                    {e.title}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Toneforløb i demoen
              <select
                value={variant}
                onChange={(e) =>
                  configure(() => setVariant(Number(e.target.value)))
                }
              >
                {variants.map((v, i) => (
                  <option key={i} value={i}>
                    {i + 1} · {v.map((t) => noteName(t.midi)).join(" → ")}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Simuleret sang
              <select
                value={scenario}
                onChange={(e) =>
                  configure(() => setScenario(e.target.value as DemoScenario))
                }
              >
                {Object.entries(DEMO_SCENARIOS).map(([id, label]) => (
                  <option key={id} value={id}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <p>
            Scoren bruger samme regler som rigtig træning. Demoregisteret er
            G3–G4; dit eget register ændres ikke.
          </p>
          <button className="secondary" onClick={() => go(1)}>
            <Play size={16} /> Afspil dette eksempel
          </button>
        </details>
        <div className="demo-note demo-limit">
          <Headphones size={18} />
          <p>
            Appen har også valgfrit medhør i hovedtelefoner og fungerer offline
            efter indlæsning. Demoen bruger ingen mikrofon og kan derfor ikke
            vise forsinkelsen i dit lydudstyr. Lydsynk til dit udstyr kalibreres
            under Indstillinger → Synk lyd og pitch.
          </p>
        </div>
      </main>
    </div>
  );
}
