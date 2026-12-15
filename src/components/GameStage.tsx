import type { SessionTask } from "../core/plans";
import type { SessionPosition } from "../core/session";
import type { PitchFrame } from "../core/scoring";
import { targetAt } from "../core/exercises";
import { livePitch } from "../core/feedback";
import { GAME_INFO } from "../core/games";
import type { GameResult } from "../core/games";
import type { SupportSound } from "../core/audioSettings";

export function GameStage({
  task,
  position,
  frames,
  inputDelayMs,
  sound = "piano",
}: {
  task: SessionTask;
  position: SessionPosition | null;
  frames: PitchFrame[];
  inputDelayMs: number;
  sound?: SupportSound;
}) {
  const g = task.game!,
    phase = position?.phase || "ready";
  const singing = phase === "singing",
    listening = phase === "reference";
  const time = position?.time ?? -1;
  const live =
    singing &&
    g.tier === 1 &&
    (g.format === "ground" || g.format === "harmony");
  const error = live
    ? livePitch(task.targets, frames, time, inputDelayMs)
    : null;
  const playing = singing ? g.phrase : listening ? g.reference : [];
  const current = targetAt(playing, time);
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
      className={`game-playfield playfield-${g.format} ${singing ? "is-singing" : ""} ${live ? "has-live-guide" : ""} `}
      aria-label={`${GAME_INFO[g.format].title} game`}
      data-game={g.format}
      data-feedback={live ? "live" : "hidden"}
    >
      {g.format === "missing" && (
        <div className="puzzle-scene">
          <div className="puzzle-thread" aria-hidden="true" />
          <div className="puzzle-pieces">
            {g.phrase.map((n, i) => {
              const hole = g.holes.includes(i),
                active = current !== undefined && current === playing[i];
              const past = singing && time + 1e-8 >= n.start + n.duration;
              return (
                <div
                  key={i}
                  className={`puzzle-piece ${hole ? (listening ? "is-preview" : "is-missing") : "is-piano"} ${active ? "is-current" : ""} ${past ? "is-past" : ""}`}
                  aria-label={`Note ${i + 1}: ${hole ? (listening ? "your part on the repeat" : "your voice") : "accompaniment"}${active ? ", now" : ""}`}
                >
                  <span className="piece-number">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <b aria-hidden="true">
                    {hole && !listening ? (past ? "·" : "?") : "♪"}
                  </b>
                  <small>
                    {hole ? "YOU" : sound === "sine" ? "TONE" : "PIANO"}
                  </small>
                </div>
              );
            })}
          </div>
          <p className="game-whisper">
            {listening ? "Remember " : "Sing "}
            {g.holes.length > 1 ? "notes" : "note"}{" "}
            {g.holes.map((index) => index + 1).join(" and ")}.
          </p>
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
                  : "YOUR NOTE"}
            </span>
            <strong>
              {live
                ? error === null
                  ? "Find your note"
                  : Math.abs(error) <= 25
                    ? "Right on pitch"
                    : error > 0
                      ? "Ease a little lower"
                      : "Reach a little higher"
                : singing
                  ? "Keep your note steady"
                  : "Remember this pitch"}
            </strong>
          </div>
        </div>
      )}
      {g.format === "harmony" && (
        <div className="harmony-scene">
          <div
            className={`harmony-sculpture ${live && error !== null && Math.abs(error) <= 25 ? "joined" : ""}`}
          >
            <div aria-hidden="true" className="harmony-block harmony-root" />
            <div aria-hidden="true" className="harmony-block harmony-fifth" />
            <span className="chord-name root-name">ROOT</span>
            <span className="chord-name fifth-name">FIFTH</span>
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
                  : singing
                    ? "Sing by ear"
                    : "Listen for your place"}
              </small>
            </div>
          </div>
          <p className="game-whisper">
            {g.tier === 3
              ? "Follow your part through the changing chords."
              : "Add your voice between the two notes."}
          </p>
        </div>
      )}

      <div className="game-time-track" aria-hidden="true">
        <i style={{ width: `${progress * 100}%` }} />
      </div>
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
          · First take {result.firstScore}/100
          {result.measurementVersion === 2 ? (
            <>
              {" "}
              · Pitch change {result.correctionGain! > 0 ? "+" : ""}
              {result.correctionGain} · Corrected pitch {result.correctedScore}
              /100
            </>
          ) : (
            " · Legacy change measurement"
          )}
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
