import { SupportSoundSelect } from "./SupportSoundSelect";
import { exactHistoryKey } from "../core/evidence";
import { useEffect, useRef, useState } from "react";
import {
  ChevronDown,
  Headphones,
  Mic,
  Play,
  RotateCcw,
  Square,
  X,
  CircleHelp,
} from "./Icons";
import {
  centsBetween,
  durationOf,
  hzToMidi,
  noteName,
  targetAt,
} from "../core/exercises";
import type { Exercise, Target as TargetNote } from "../core/exercises";
import type { Metrics } from "../core/scoring";
import { ROUND_LENGTH } from "../core/rounds";
import type { Attempt } from "../core/storage";
import { usePractice } from "../hooks/usePractice";
import { PitchLane } from "./PitchLane";
import { PitchChart } from "./PitchChart";
import { fmt } from "./History";
import { MicrophoneStatus, MicrophoneGuide } from "./MicrophoneInfo";
import { levelFeedback } from "../core/levels";
import type { PracticeContext } from "../core/practice";
function ScoringInfo({ exercise }: { exercise: Exercise }) {
  return (
    <details className="scoring-info">
      <summary>
        <CircleHelp size={16} /> How this exercise is scored{" "}
        <ChevronDown size={16} />
      </summary>
      <p>
        Accuracy {Math.round(exercise.weights[0] * 100)} % · Stability{" "}
        {Math.round(exercise.weights[1] * 100)} % · Onset{" "}
        {Math.round(exercise.weights[2] * 100)} %.
      </p>
      <p>
        Accuracy is the average absolute distance from the target pitch.
        Stability measures variation around your own average pitch. Onset
        measures the first 250 ms of voiced sound on each note. Lower is better.
        100 cents equals one semitone.
      </p>
      <p>
        Accuracy and onset score 100 − 1.25 × cents; stability scores 100 − 2 ×
        cents, each capped at 0–100. The weighted score is multiplied by pitch
        coverage. Silence and unclear sound reduce coverage. The first{" "}
        {exercise.settle.toLocaleString("en-GB")} seconds of each note are
        settling time for accuracy and stability.
      </p>
    </details>
  );
}
export function Lesson({
  session,
  context,
  exercise,
  targets,
  roundIndex,
  history,
  onSaved,
  onExit,
  onContinue,
  onHistory,
}: {
  session?: {
    label: string;
    completed: number;
    total: number;
    continueLabel?: string;
  };
  context: PracticeContext;
  exercise: Exercise;
  targets: TargetNote[];
  roundIndex: number;
  history: Attempt[];
  onSaved: () => void;
  onExit: () => void;
  onContinue: (result: Metrics) => void;
  onHistory: () => void;
}) {
  const total = session?.total || ROUND_LENGTH;
  const practice = usePractice(exercise, targets, onSaved, context);
  const {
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
    busy,
    reset,
    listen,
    sing,
  } = practice;
  const matching = () =>
    history.filter((a) => exactHistoryKey(a) === practice.historyKey);
  const [previous, setPrevious] = useState(matching);
  const heading = useRef<HTMLHeadingElement>(null);
  const screen =
    phase === "intro" || phase === "reference"
      ? "listen"
      : phase === "ready" || phase === "permission"
        ? "ready"
        : phase;
  useEffect(() => {
    if (screen !== "result")
      setPrevious(
        history.filter((a) => exactHistoryKey(a) === practice.historyKey),
      );
  }, [screen, history, practice.historyKey]);
  useEffect(() => {
    window.scrollTo(0, 0);
    heading.current?.focus({ preventScroll: true });
  }, [screen]);
  const current = targetAt(targets, frames.at(-1)?.time ?? time),
    last = frames.at(-1),
    cents = last?.hz && current ? centsBetween(last.hz, current.midi) : null;
  const improvement =
    result && previous.length
      ? result.score - previous.at(-1)!.metrics.score
      : null;
  const record =
    !!result &&
    previous.length > 0 &&
    result.score > Math.max(...previous.map((a) => a.metrics.score));
  const title =
    screen === "listen"
      ? targets.length === 1
        ? "Listen to the note"
        : "Listen to the notes"
      : screen === "ready"
        ? exercise.accompanied
          ? `Sing with the ${practice.supportSound === "piano" ? "piano" : "sine tone"}`
          : "Now it’s your turn"
        : screen === "countdown"
          ? "Ready, set …"
          : screen === "singing"
            ? "Let your voice find the note"
            : "Your result";
  function retry() {
    setPrevious(matching());
    reset();
  }
  return (
    <div className={`lesson practice-lesson lesson-${screen}`}>
      <header className="lesson-header">
        <button
          className="icon-button"
          onClick={onExit}
          aria-label="Exit exercise"
        >
          <X size={25} />
        </button>
        <div className="lesson-progress">
          <div className="lesson-meta">
            <span>
              {session && `${session.label} · `}
              {exercise.title}
            </span>
            <span>
              {session
                ? `${session.completed} of ${total} passed`
                : `Sequence ${roundIndex + 1} of ${total}`}
            </span>
          </div>
          <div
            className="step-track"
            role="progressbar"
            aria-label={session ? "Level progress" : "Round sequences"}
            aria-valuemin={0}
            aria-valuemax={total}
            aria-valuenow={
              session
                ? session.completed
                : roundIndex + (screen === "result" ? 1 : 0)
            }
          >
            {Array.from({ length: total }, (_, n) => (
              <span
                key={n}
                className={
                  session
                    ? n < session.completed
                      ? "filled"
                      : ""
                    : n < roundIndex ||
                        (n === roundIndex && screen === "result")
                      ? "filled"
                      : n === roundIndex
                        ? "current"
                        : ""
                }
              />
            ))}
          </div>
        </div>
      </header>
      <main className="lesson-main">
        <div className="lesson-screen">
          <div className="lesson-heading">
            <h1 ref={heading} tabIndex={-1}>
              {title}
            </h1>
            <p
              className={
                screen === "result" && result!.coverage >= 0.3
                  ? "sr-only"
                  : undefined
              }
            >
              {screen !== "result"
                ? exercise.instruction
                : result!.coverage < 0.3
                  ? "We heard only a little of your voice. Try a clear “ah” closer to the microphone."
                  : "Listen to your singing or move to the next sequence."}
            </p>
          </div>
          {exercise.accompanied && screen === "listen" && (
            <SupportSoundSelect
              value={practice.supportSound}
              onChange={practice.setSupportSound}
              disabled={busy}
            />
          )}
          {screen !== "result" && (
            <>
              <div
                className={`training-stage ${screen === "singing" ? "singing-stage" : ""}`}
              >
                <div className="training-status" role="status">
                  {screen === "countdown" ? (
                    <>
                      <span className="countdown">{count}</span>
                      <span>
                        The notes are approaching. Get your voice ready.
                      </span>
                    </>
                  ) : screen === "singing" ? (
                    <>
                      <Mic size={20} />
                      <strong>
                        {last?.hz ? noteName(hzToMidi(last.hz)) : "—"}
                      </strong>
                      <span>
                        {cents === null
                          ? "Sing a clear “ah”"
                          : Math.abs(cents) < 20
                            ? "Right on pitch"
                            : cents > 0
                              ? "A little lower"
                              : "A little higher"}
                      </span>
                    </>
                  ) : phase === "reference" ? (
                    <>
                      <Headphones size={20} />
                      <span>Listen as the notes pass the line.</span>
                    </>
                  ) : null}
                </div>
                <PitchLane
                  targets={targets}
                  frames={screen === "singing" ? frames : []}
                  time={
                    screen === "listen"
                      ? phase === "reference"
                        ? time
                        : -1.6
                      : screen === "ready"
                        ? -3
                        : time
                  }
                  phase={
                    screen === "listen"
                      ? "reference"
                      : screen === "singing"
                        ? "singing"
                        : "prepare"
                  }
                  inputDelayMs={practice.sync.inputMs}
                />
              </div>
              {screen === "ready" && <MicrophoneGuide />}
            </>
          )}
          {screen === "result" && result && (
            <div className="result">
              <div className="score-area">
                <div className="score-value">
                  <strong>{result.score}</strong>
                  <span>out of 100 points</span>
                </div>
                {record ? (
                  <span className="result-badge">Your best score</span>
                ) : improvement !== null ? (
                  <span className="result-badge">
                    {improvement > 0 ? "+" : ""}
                    {improvement} points since last time
                  </span>
                ) : null}
              </div>
              {session && (
                <p className="level-result-note" role="status">
                  {saveWarning
                    ? "This attempt could not be saved and will not count."
                    : levelFeedback(result, practice.firstAttempt)}
                </p>
              )}
              {recording && (
                <div className="recording-player">
                  <button className="secondary full" onClick={replay}>
                    {replaying ? <Square size={18} /> : <Play size={18} />}
                    {replaying ? "Stop your recording" : "Hear your singing"}
                  </button>
                  {(replaying || replayTime > 0) && (
                    <div
                      className="time-progress"
                      role="progressbar"
                      aria-label="Your singing playback"
                      aria-valuemin={0}
                      aria-valuemax={durationOf(targets)}
                      aria-valuenow={replayTime}
                    >
                      <span
                        style={{
                          width: `${(replayTime / durationOf(targets)) * 100}%`,
                        }}
                      />
                    </div>
                  )}
                </div>
              )}
              <details className="attempt-detail">
                <summary>
                  Measurements and sequence <ChevronDown size={17} />
                </summary>
                <div className="result-metrics">
                  <div>
                    <span>Accuracy</span>
                    <strong>
                      {fmt(result.accuracyCents)}
                      <small> cents</small>
                    </strong>
                  </div>
                  <div>
                    <span>Stability</span>
                    <strong>
                      {fmt(result.stabilityCents)}
                      <small> cents</small>
                    </strong>
                  </div>
                  <div>
                    <span>Onset</span>
                    <strong>
                      {fmt(result.onsetCents)}
                      <small> cents</small>
                    </strong>
                  </div>
                  <div>
                    <span>Coverage</span>
                    <strong>
                      {fmt(result.coverage * 100)}
                      <small> %</small>
                    </strong>
                  </div>
                </div>
                <p className="metrics-caption">
                  Lower cents is better · Higher coverage is better
                </p>

                <PitchChart
                  targets={targets}
                  frames={frames}
                  time={time}
                  active={false}
                />
                <ScoringInfo exercise={exercise} />
              </details>
              <p className="saved-status" role="status">
                {saveWarning ? "Result not saved." : "Saved on your device"}
              </p>
            </div>
          )}
          {error && (
            <div className="notice" role="alert">
              {error}
            </div>
          )}
          {saveWarning && (
            <div className="notice" role="alert">
              {saveWarning}
            </div>
          )}
        </div>
      </main>
      <footer className="lesson-footer">
        <MicrophoneStatus name={practice.microphone} />
        {screen !== "result" &&
          (practice.monitoring || practice.sync.enabled) && (
            <p className="monitor-status">
              Monitoring: {practice.monitoring ? "On · use headphones" : "Off"}
              {practice.sync.enabled && " · Audio sync active"}
            </p>
          )}
        {screen === "listen" &&
          (phase === "reference" ? (
            <button className="secondary full" onClick={reset}>
              <Square size={17} /> Stop playback
            </button>
          ) : (
            <button className="primary full" onClick={listen}>
              <Play size={18} fill="currentColor" /> Play reference
            </button>
          ))}
        {screen === "ready" && (
          <>
            {exercise.accompanied && (
              <label className="headphones-check lesson-headphones">
                <input
                  type="checkbox"
                  checked={practice.headphones}
                  onChange={(event) =>
                    practice.setHeadphones(event.target.checked)
                  }
                />
                I’m wearing headphones
              </label>
            )}
            <button
              className="primary full"
              disabled={
                phase === "permission" ||
                (!!exercise.accompanied && !practice.headphones)
              }
              onClick={sing}
            >
              <Mic size={19} />
              {phase === "permission"
                ? "Waiting for the microphone …"
                : exercise.accompanied
                  ? `Sing with the ${practice.supportSound === "piano" ? "piano" : "sine tone"}`
                  : "Sing now"}
            </button>
            <button className="text-button" disabled={busy} onClick={listen}>
              <RotateCcw size={16} /> Listen again
            </button>
          </>
        )}
        {(screen === "countdown" || screen === "singing") && (
          <button className="secondary full" onClick={reset}>
            <Square size={16} /> Stop attempt
          </button>
        )}
        {screen === "result" && (
          <>
            <div className="result-actions">
              <button
                className="primary full"
                onClick={() => onContinue(result!)}
              >
                {session?.continueLabel ||
                  (session
                    ? session.completed === session.total
                      ? "See level result"
                      : "Next exercise"
                    : roundIndex + 1 === ROUND_LENGTH
                      ? "See round result"
                      : "Next sequence")}
              </button>
              <button className="secondary full" onClick={retry}>
                <RotateCcw size={18} /> Try again
              </button>
            </div>
            <div className="result-links">
              <button className="text-button" onClick={onHistory}>
                See your progress
              </button>
              <button className="text-button" onClick={onExit}>
                Back to exercises
              </button>
            </div>
          </>
        )}
      </footer>
    </div>
  );
}
