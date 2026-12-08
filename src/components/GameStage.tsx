import { useState } from "react";
import type { SessionTask } from "../core/plans";
import type { SessionPosition } from "../core/session";
import type { PitchFrame } from "../core/scoring";
import { centsBetween } from "../core/exercises";
import { GAME_INFO, scoreGame } from "../core/games";
import type { GameResult, PitchJudgment } from "../core/games";
import { GameArt } from "./SkillIcon";
import { Play, ArrowRight, RefreshCw, Volume2 } from "./Icons";

export function gameCue(
  task: SessionTask,
  p: SessionPosition | null,
  correcting = false,
) {
  const g = task.game!;
  if (!p)
    return {
      title: "A little moment…",
      detail: "Getting the piano and microphone ready",
    };
  if (p.phase === "ready")
    return {
      title: GAME_INFO[g.format].title,
      detail: GAME_INFO[g.format].subtitle,
    };
  if (p.phase === "rest" || p.phase === "finished")
    return {
      title:
        g.format === "detective" && !correcting
          ? "Now, use your ears"
          : "A breath between notes",
      detail:
        g.format === "detective" && !correcting
          ? "Listen to your take before judging it"
          : "The next round follows automatically",
    };
  if (p.phase === "reference")
    return {
      title:
        g.format === "harmony" && g.tier === 2
          ? "Hear the chord"
          : g.format === "glide"
            ? "Hear start and landing"
            : g.format === "memory"
              ? "Catch this note"
              : "Listen closely",
      detail:
        g.format === "transpose"
          ? "Remember the shape of the phrase"
          : g.format === "missing"
            ? "Remember every piece of the phrase"
            : g.format === "detective" && correcting
              ? "Hear the reference, then try your correction"
              : "Let the piano give you your starting point",
    };
  if (p.phase === "prepare")
    return {
      title:
        g.format === "memory"
          ? "Keep it in your mind"
          : g.format === "transpose"
            ? "Your new starting note"
            : "Your turn soon",
      detail:
        g.format === "memory"
          ? "Keep the first note, even if other notes appear"
          : g.format === "transpose"
            ? "Move the whole phrase from this note"
            : "Take a comfortable breath",
    };
  const time = p.time;
  if (g.format === "missing") {
    const gap = task.targets.find(
      (t) => time >= t.start && time < t.start + t.duration,
    );
    return {
      title: gap ? "You are the missing note" : "Listen for your space",
      detail: gap
        ? "Fill this piece with your voice"
        : "The piano stops when it’s your turn",
    };
  }
  const titles = {
    detective: correcting ? "Try your correction" : "Sing your first take",
    missing: "Fill the space",
    transpose: "Give it a new beginning",
    glide:
      time < 0.8
        ? "Begin on the first note"
        : time < 3
          ? "Glide towards your landing"
          : "Land and hold",
    ground: "Keep your own note",
    harmony: "Complete the chord",
    memory: "Bring the note back",
  };
  return {
    title: titles[g.format],
    detail:
      g.format === "glide"
        ? g.tier === 1
          ? "Your voice moves the glider"
          : "Trust your ears — the voice marker is hidden"
        : g.format === "ground"
          ? "Let the piano move. Stay on your note."
          : g.format === "harmony"
            ? "Your voice is the missing third"
            : "Sing comfortably. The result comes afterwards.",
  };
}

export function GameStage({
  task,
  position,
  frames,
  inputDelayMs,
}: {
  task: SessionTask;
  position: SessionPosition | null;
  frames: PitchFrame[];
  inputDelayMs: number;
}) {
  const g = task.game!,
    phase = position?.phase || "ready";
  const singing = phase === "singing",
    listening = phase === "reference";
  const time = position?.time ?? -1;
  const heardTime = Math.max(0, time - (singing ? inputDelayMs / 1000 : 0));
  const relevant = frames.filter(
    (f) =>
      f.time <= heardTime + 0.05 && f.time >= heardTime - 0.25 && f.hz !== null,
  );
  const hz = relevant.at(-1)?.hz;
  const target =
    task.targets.find(
      (t) => heardTime >= t.start && heardTime < t.start + t.duration,
    ) ?? task.targets.at(-1)!;
  const error = hz ? centsBetween(hz, target.midi) : null;
  const live =
    singing &&
    g.tier === 1 &&
    ["glide", "ground", "harmony"].includes(g.format);
  const revealed =
    (phase === "rest" || phase === "finished") && g.format !== "detective";
  const result = revealed
    ? scoreGame({ targets: task.targets, game: g }, frames)
    : null;
  const progress = singing
    ? Math.min(1, Math.max(0, time / g.responseSeconds))
    : listening
      ? Math.min(
          1,
          Math.max(
            0,
            time / Math.max(...g.reference.map((t) => t.start + t.duration)),
          ),
        )
      : 0;
  return (
    <section
      className={`game-playfield playfield-${g.format} ${singing ? "is-singing" : ""} ${live ? "has-live-guide" : ""}`}
      aria-label={`${GAME_INFO[g.format].title} game`}
      data-game={g.format}
      data-feedback={live ? "live" : revealed ? "revealed" : "hidden"}
    >
      {g.format === "missing" && (
        <div className="puzzle-scene">
          <div className="puzzle-thread" aria-hidden="true" />
          <div className="puzzle-pieces">
            {g.phrase.map((n, i) => {
              const hole = g.holes.includes(i),
                active = singing
                  ? time >= n.start && time < n.start + n.duration
                  : listening &&
                    time >= g.reference[i].start &&
                    time < g.reference[i].start + g.reference[i].duration;
              const past = singing && time >= n.start + n.duration;
              return (
                <div
                  key={i}
                  className={`puzzle-piece ${hole && !listening ? "is-missing" : "is-piano"} ${active ? "is-current" : ""} ${past ? "is-filled" : ""}`}
                  aria-label={`Note ${i + 1}: ${hole ? "your voice" : "piano"}${active ? ", now" : ""}`}
                >
                  <span className="piece-number">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <b aria-hidden="true">
                    {hole && !listening ? (past ? "●" : "?") : "♪"}
                  </b>
                  <small>{hole && !listening ? "YOU" : "PIANO"}</small>
                </div>
              );
            })}
          </div>
          <p className="game-whisper">
            {listening
              ? "Hear the whole picture."
              : "A space only your voice can fill."}
          </p>
        </div>
      )}
      {g.format === "transpose" && (
        <div className="constellation-scene">
          <div className="constellation-orbit orbit-one" />
          <div className="constellation-orbit orbit-two" />
          <svg
            className="constellation"
            viewBox="0 0 360 300"
            aria-hidden="true"
          >
            <path
              d="M52 202 Q122 80 192 155 T308 78"
              className="constellation-trail"
            />
            {Array.from({ length: g.reference.length }, (_, i) => {
              const x = 52 + (i * 256) / Math.max(1, g.reference.length - 1),
                y = listening
                  ? 195 -
                    (g.reference[i].midi -
                      Math.min(...g.reference.map((n) => n.midi))) *
                      13
                  : 145 + Math.sin(i * 1.8) * 45;
              return (
                <g
                  key={i}
                  transform={`translate(${x} ${y})`}
                  className={
                    listening &&
                    time >= g.reference[i].start &&
                    time < g.reference[i].start + g.reference[i].duration
                      ? "star current"
                      : "star"
                  }
                >
                  <circle r="24" />
                  <path d="M0 -12 L3 -3 L12 0 L3 3 L0 12 L-3 3 L-12 0 L-3 -3 Z" />
                </g>
              );
            })}
          </svg>
          <div className="constellation-anchor">
            <span>
              {listening
                ? "ORIGINAL PHRASE"
                : phase === "prepare"
                  ? "NEW START"
                  : "YOUR PHRASE"}
            </span>
            <strong>
              {listening ? "Remember its shape" : "Same melody. New home."}
            </strong>
          </div>
          <span className="constellation-caption">
            {singing
              ? "No pitch guide · use your inner ear"
              : "A new place for the same constellation"}
          </span>
        </div>
      )}
      {g.format === "glide" && (
        <div
          className={`landing-scene ${g.tier === 3 && singing ? "landing-hidden" : ""}`}
        >
          <div className="landing-cloud cloud-one" />
          <div className="landing-cloud cloud-two" />
          <svg
            className="landing-route"
            viewBox="0 0 360 300"
            aria-hidden="true"
          >
            <path d="M45 225 C110 225 180 65 295 65" />
            <circle cx="45" cy="225" r="8" />
            <ellipse cx="295" cy="78" rx="33" ry="10" />
          </svg>
          {(() => {
            const from = task.targets[0].midi,
              to = task.targets[1].midi;
            const pitchProgress =
              live && hz
                ? Math.max(
                    -0.15,
                    Math.min(
                      1.15,
                      (69 + 12 * Math.log2(hz / 440) - from) / (to - from),
                    ),
                  )
                : Math.max(0, Math.min(1, (heardTime - 0.8) / 2.2));
            return (
              <div
                className="voice-glider"
                style={{
                  left: `${live ? 14 + Math.max(0, Math.min(1, heardTime / 3)) * 67 : 46}%`,
                  top: `${live ? 70 - pitchProgress * 48 : 46}%`,
                }}
              >
                <GameArt game="glide" size={112} />
              </div>
            );
          })()}
          <span className="landing-label">
            {live
              ? "Your voice is the glider"
              : singing
                ? "Listen for your landing"
                : "Start · Glide · Hold"}
          </span>
          {live && (
            <div className="live-readout" aria-live="off">
              {error === null
                ? "Sing to take flight"
                : heardTime < 0.8
                  ? "Hold your starting note"
                  : heardTime < 3
                    ? "Keep your voice moving"
                    : `${Math.abs(Math.round(error))} cents ${error < -10 ? "below" : error > 10 ? "above" : "from"} the landing`}
            </div>
          )}
        </div>
      )}
      {g.format === "ground" && (
        <div className="balance-scene">
          <div className="balance-weather">
            <i />
            <i />
            <i />
            <i />
          </div>
          <div
            className={`balance-instrument ${!live && singing ? "covered" : ""}`}
          >
            <div
              className="balance-beam"
              style={{
                transform: `rotate(${live && error !== null ? Math.max(-22, Math.min(22, -error / 5)) : 0}deg)`,
              }}
            >
              <span className="balance-note">♪</span>
            </div>
            <div className="balance-pivot" />
            <div className="balance-shadow" />
          </div>
          <div className="balance-caption">
            <span>
              {live
                ? "FIND YOUR BALANCE"
                : singing
                  ? "TRUST YOUR OWN EARS"
                  : "YOUR NOTE IS YOUR CENTRE"}
            </span>
            <strong>
              {live
                ? error === null
                  ? "Find your note"
                  : Math.abs(error) <= 25
                    ? "Stay with this feeling"
                    : error > 0
                      ? "Ease a little lower"
                      : "Reach a little higher"
                : "Let the music move around you"}
            </strong>
          </div>
        </div>
      )}
      {g.format === "harmony" && (
        <div className="harmony-scene">
          <div
            className={`harmony-sculpture ${live && error !== null && Math.abs(error) < 25 ? "joined" : ""}`}
          >
            <div className="harmony-block harmony-root">
              <span>ROOT</span>
            </div>
            <div className="harmony-block harmony-fifth">
              <span>FIFTH</span>
            </div>
            <div className="harmony-voice">
              <span className="harmony-note">♪</span>
              <strong>YOUR THIRD</strong>
              <small>
                {live
                  ? error === null
                    ? "Add your voice"
                    : Math.abs(error) <= 25
                      ? "Coming together"
                      : error > 0
                        ? "A little lower"
                        : "A little higher"
                  : "Listen for your place"}
              </small>
            </div>
          </div>
          <p className="game-whisper">
            {g.tier === 3
              ? "Follow your part through the changing chords."
              : "Three voices. One whole."}
          </p>
        </div>
      )}
      {g.format === "memory" && (
        <div className={`memory-scene memory-${phase}`}>
          <div className="memory-halo halo-one" />
          <div className="memory-halo halo-two" />
          <div className="memory-lantern">
            <GameArt game="memory" size={210} />
          </div>
          <div className="memory-caption">
            <span>
              {listening
                ? "KEEP THIS LITTLE LIGHT"
                : phase === "prepare"
                  ? "THE NOTE IS STILL WITH YOU"
                  : singing
                    ? "LET IT FIND YOUR VOICE"
                    : "A NOTE TO REMEMBER"}
            </span>
            <strong>
              {listening
                ? "Listen"
                : phase === "prepare"
                  ? "Remember"
                  : singing
                    ? "Return"
                    : "Breathe"}
            </strong>
          </div>
          {phase === "prepare" && (
            <div className="memory-dots" aria-label="Remember the first note">
              {[0, 1, 2].map((n) => (
                <i key={n} style={{ animationDelay: `${n * 0.3}s` }} />
              ))}
            </div>
          )}
        </div>
      )}
      {g.format === "detective" && (
        <div className="take-scene">
          <div className="take-disc">
            <span>♪</span>
            <i />
          </div>
          <div className="take-caption">
            <span>LISTEN WITH CURIOSITY</span>
            <strong>
              {listening
                ? "The reference"
                : singing
                  ? "Your voice, your take"
                  : "Keep the sound in mind"}
            </strong>
            <p>No pitch clues yet. Your ears go first.</p>
          </div>
        </div>
      )}
      {result ? (
        <div className="game-round-result" role="status">
          <strong>
            {result.metrics.score}
            <small>/100</small>
          </strong>
          <span>
            {result.metrics.coverage < 0.9
              ? "Some of your voice was missing"
              : result.metrics.accuracyCents === null
                ? "Try again with a clear voice"
                : `${Math.round(result.metrics.accuracyCents)} cents of pitch deviation`}
            <small>
              {g.format === "glide" && (result.game.movementCoverage ?? 0) < 0.8
                ? "Keep singing through the whole glide"
                : g.format === "glide" &&
                    (result.game.movementSmoothness ?? 0) < 55
                  ? "Slide smoothly instead of jumping between notes"
                  : "Saved to this step on your path"}
            </small>
          </span>
        </div>
      ) : (
        <div className="game-time-track" aria-hidden="true">
          <i style={{ width: `${progress * 100}%` }} />
        </div>
      )}
    </section>
  );
}

const judgmentLabels: Record<PitchJudgment, string> = {
  low: "Too low",
  close: "Close",
  high: "Too high",
};
export function DetectiveDesk({
  task,
  replaying,
  onReplay,
  onRepair,
  onRetry,
}: {
  task: SessionTask;
  replaying: string | null;
  onReplay: (which: "reference" | "voice") => void;
  onRepair: (judgments: PitchJudgment[], focus?: number) => void;
  onRetry: () => void;
}) {
  const [answers, setAnswers] = useState<(PitchJudgment | undefined)[]>(
    task.targets.map(() => undefined),
  );
  const [focus, setFocus] = useState<number | null>(null);
  const advanced = task.game!.tier === 3;
  const complete = advanced
    ? focus === -1 || (focus !== null && !!answers[focus])
    : answers.every(Boolean);
  return (
    <section className="detective-desk" aria-label="Judge your recording">
      <div className="detective-heading">
        <GameArt game="detective" size={66} />
        <div>
          <span className="eyebrow">PITCH DETECTIVE</span>
          <h1>What did you hear?</h1>
        </div>
      </div>
      <p>
        {advanced
          ? "Find the note that needs the most care — or decide they were all close."
          : "Compare the two recordings. Judge your pitch before seeing the measurement."}
      </p>
      <div className="listening-deck">
        {(["reference", "voice"] as const).map((which) => (
          <button
            key={which}
            className={`deck-button deck-${which} ${replaying === which ? "is-replaying" : ""}`}
            disabled={!!replaying}
            onClick={() => onReplay(which)}
          >
            <span className="mini-record">
              <i />
              <Play size={22} />
            </span>
            <strong>{which === "reference" ? "The piano" : "Your take"}</strong>
            <small>{replaying === which ? "Playing…" : "Tap to listen"}</small>
          </button>
        ))}
      </div>
      {advanced && (
        <div
          className="detective-focus"
          role="group"
          aria-label="Which note needs most care?"
        >
          {task.targets.map((_, i) => (
            <button
              key={i}
              aria-pressed={focus === i}
              onClick={() => setFocus(i)}
            >
              Note {i + 1}
            </button>
          ))}
          <button
            aria-pressed={focus === -1}
            onClick={() => {
              setFocus(-1);
              setAnswers(task.targets.map(() => "close"));
            }}
          >
            All close
          </button>
        </div>
      )}
      <div className="judgment-list">
        {task.targets.map(
          (_, i) =>
            (!advanced || focus === i) && (
              <fieldset key={i}>
                <legend>
                  {task.targets.length === 1
                    ? "My pitch was…"
                    : `Note ${i + 1} was…`}
                </legend>
                <div className="judgment-options">
                  {(["low", "close", "high"] as const).map((answer) => (
                    <button
                      key={answer}
                      aria-pressed={answers[i] === answer}
                      onClick={() =>
                        setAnswers((a) =>
                          a.map((v, j) => (i === j ? answer : v)),
                        )
                      }
                    >
                      {judgmentLabels[answer]}
                    </button>
                  ))}
                </div>
              </fieldset>
            ),
        )}
      </div>
      <button
        className="primary"
        disabled={!complete || !!replaying}
        onClick={() =>
          onRepair(
            answers.map((a) => a ?? "close"),
            advanced ? focus! : undefined,
          )
        }
      >
        Sing my correction <ArrowRight size={19} />
      </button>
      <button className="text-button" disabled={!!replaying} onClick={onRetry}>
        <RefreshCw size={16} /> Record a fresh first take
      </button>
      <p className="detective-footnote">
        <Volume2 size={14} /> Your first take is measured after you decide.
      </p>
    </section>
  );
}
export function GameMeasurements({ result }: { result: GameResult }) {
  return (
    <small className="game-measurements">
      {result.format === "detective" ? (
        <>
          Judgment:{" "}
          {result.judgmentAccuracy === null
            ? "not enough clear voice"
            : `${result.judgmentAccuracy}%`}{" "}
          · First take {result.firstScore}/100 · Change{" "}
          {(result.correctionGain ?? 0) > 0 ? "+" : ""}
          {result.correctionGain}
          {result.judgmentAccuracy !== 100 &&
            " · Bronze needs a correct judgment and an accurate correction"}
        </>
      ) : result.format === "glide" ? (
        <>
          Voiced glide: {Math.round((result.movementCoverage ?? 0) * 100)}% ·
          Movement: {Math.round(result.movementSmoothness ?? 0)}%
        </>
      ) : (
        <>
          Each note heard:{" "}
          {result.noteCoverage
            .map((n) => `${Math.round(n * 100)}%`)
            .join(" · ")}
        </>
      )}
    </small>
  );
}
