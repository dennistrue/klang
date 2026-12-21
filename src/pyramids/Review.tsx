import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  ChartNoAxesCombined,
  ChevronDown,
  Play,
  RotateCcw,
  Square,
} from "../components/Icons";
import { AudioEngine, audioError } from "../core/audio";
import type { VoiceRange } from "../core/exercises";
import { PATTERNS, inKey, pitchName, type Pattern, type Run } from "./plan";
import { average, readPyramids, series, type Result } from "./progress";

type SelectRun = (run: Run) => void;

function onePyramid(row: Result): Run {
  const notes = row.notes.map((n) => n.midi);
  const steps = notes.slice(1, 5).map((n, i) => n - notes[i]);
  return {
    options: {
      pattern: row.pattern,
      guide: row.guide,
      count: 1,
      start: notes[0],
      shift: 1,
    },
    pyramids: [{ root: notes[0], notes, steps }],
  };
}

function VoiceClip({ clip }: { clip: Blob }) {
  const [engine] = useState(() => new AudioEngine());
  const [playing, setPlaying] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    const stop = () => {
      engine.stop();
      setPlaying(false);
    };
    document.addEventListener("visibilitychange", stop);
    return () => {
      document.removeEventListener("visibilitychange", stop);
      engine.close();
    };
  }, [engine]);
  function toggle() {
    if (playing) {
      engine.stop();
      setPlaying(false);
      return;
    }
    setError("");
    setPlaying(true);
    function fail(msg: string) {
      setPlaying(false);
      setError(msg);
    }
    void engine
      .replay(
        clip,
        () => {},
        () => setPlaying(false),
        fail,
      )
      .catch((e) => fail(audioError(e)));
  }
  return (
    <>
      <button className="secondary" onClick={toggle}>
        {playing ? (
          <>
            <Square size={15} /> Stop
          </>
        ) : (
          <>
            <Play size={15} /> Hear my voice
          </>
        )}
      </button>
      {error && <p role="alert">{error}</p>}
    </>
  );
}

const displayDate = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});
const guideNames = { solo: "Solo", piano: "Piano", sine: "Sine tone" };
const cents = (n: number | null) => (n === null ? "–" : `${Math.round(n)}¢`);

function ResultList({
  rows,
  history,
  onSelect,
  clips,
  range,
}: {
  rows: Result[];
  history: Result[];
  onSelect: SelectRun;
  clips?: Map<string, Blob>;
  range?: VoiceRange;
}) {
  const [open, setOpen] = useState("");
  const comparisons = useMemo(() => {
    const prev = new Map<string, Result>(),
      deltas = new Map<string, number>();
    for (const row of history) {
      const key = series(row),
        last = prev.get(key);
      if (last) deltas.set(row.id, row.score - last.score);
      prev.set(key, row);
    }
    return deltas;
  }, [history]);
  return (
    <div className="pyr-rows">
      {rows.map((row, i) => {
        const expanded = open === row.id;
        const delta = comparisons.get(row.id);
        const clip = clips?.get(row.id);
        const repeatable =
          !range ||
          row.notes.every((n) => n.midi >= range.low && n.midi <= range.high);
        const coverage = average(row.notes.map((n) => n.coverage));
        const errors = row.notes.flatMap((n) =>
          n.cents === null ? [] : [n.cents],
        );
        return (
          <section className="pyr-result" key={row.id}>
            <button
              className="pyr-result-head"
              aria-expanded={expanded}
              onClick={() => setOpen(expanded ? "" : row.id)}
            >
              <span>
                <strong>
                  {clips ? `${i + 1}. ` : ""}
                  {pitchName(row.notes[0].midi)} · {PATTERNS[row.pattern].label}
                </strong>
                <small>
                  {clips
                    ? `${coverage}% sung`
                    : displayDate.format(new Date(row.date))}{" "}
                  · {guideNames[row.guide]}
                </small>
              </span>
              <b>
                {row.score}
                <small>/100</small>
              </b>
              <ChevronDown size={18} />
            </button>
            {expanded && (
              <div className="pyr-result-body">
                {delta !== undefined && (
                  <p className="pyr-comparison">
                    {delta === 0
                      ? "Same score as"
                      : `${Math.abs(delta)} ${Math.abs(delta) === 1 ? "point" : "points"} ${delta > 0 ? "above" : "below"}`}{" "}
                    your last try with these notes and settings.
                  </p>
                )}
                <p>
                  {coverage === 0
                    ? "No voice detected. Check your microphone."
                    : `${coverage}% sung · ${errors.length ? cents(average(errors)) + " average pitch error" : "Too little pitch data"}`}
                </p>
                <table>
                  <thead>
                    <tr>
                      <th>Note</th>
                      <th>Sung</th>
                      <th>Pitch error</th>
                      <th>Score</th>
                    </tr>
                  </thead>
                  <tbody>
                    {row.notes.map((note, index) => (
                      <tr key={index}>
                        <th>
                          {inKey(note.midi, row.notes[0].midi, row.pattern)}
                        </th>
                        <td>{note.coverage}%</td>
                        <td>{cents(note.cents)}</td>
                        <td>
                          <span style={{ width: note.score + "%" }} />
                          {note.score}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <div className="pyr-row-actions">
                  {clip && <VoiceClip clip={clip} />}
                  {repeatable ? (
                    <button
                      className="secondary"
                      onClick={() => onSelect(onePyramid(row))}
                    >
                      <RotateCcw size={15} />
                      Practise this one
                    </button>
                  ) : (
                    <p>Outside your current range.</p>
                  )}
                </div>
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}

export function Review({
  rows,
  clips,
  warning,
  onRetry,
  onSelect,
  onBack,
}: {
  rows: Result[];
  clips: Map<string, Blob>;
  warning: string;
  onRetry: () => void;
  onSelect: SelectRun;
  onBack: () => void;
}) {
  const [history] = useState(readPyramids);
  const notes = rows.flatMap((row) => row.notes);
  const score = average(rows.map((row) => row.score));
  const sung = average(notes.map((n) => n.coverage));
  return (
    <main className="pyr-paper pyr-review">
      <header className="pyr-top">
        <button onClick={onBack}>
          <ArrowLeft size={18} />
          Pyramids
        </button>
        <a href="#pyramids/progress">
          <ChartNoAxesCombined size={18} /> Progress
        </a>
      </header>
      <div className="pyr-total">
        <h1>
          {score}
          <small> / 100</small>
        </h1>
        <p>
          {rows.length === 1 ? "1 pyramid" : rows.length + " pyramids"} · {sung}
          % sung
        </p>
      </div>
      {sung === 0 && (
        <p className="notice">
          No voice detected. Check microphone access or move a little closer.
        </p>
      )}
      {warning && (
        <p className="notice" role="alert">
          {warning}
        </p>
      )}
      <h2>By pyramid</h2>
      <p>Open a score to see each note or hear your voice.</p>
      <ResultList
        rows={rows}
        history={history.rows}
        clips={clips}
        onSelect={onSelect}
      />
      <div className="pyr-actions">
        <div>
          <button className="secondary" onClick={onBack}>
            Change setup
          </button>
          <button className="primary" onClick={onRetry}>
            <RotateCcw size={17} />
            Sing again
          </button>
        </div>
      </div>
      <a className="pyr-home" href="#sti">
        Back to the path
      </a>
    </main>
  );
}

export function Progress({
  range,
  onSelect,
}: {
  range: VoiceRange;
  onSelect: SelectRun;
}) {
  const [{ rows, warning }] = useState(readPyramids);
  const [filter, setFilter] = useState<Pattern | "all">("all");
  const [limit, setLimit] = useState(20);
  const patterns = [...new Set(rows.map((r) => r.pattern))];
  const visible = rows
    .filter((row) => filter === "all" || row.pattern === filter)
    .reverse();
  return (
    <main className="pyr-paper pyr-review">
      <header className="pyr-top">
        <a href="#pyramids">
          <ArrowLeft size={18} />
          Pyramids
        </a>
      </header>
      <h1>Pyramid progress</h1>
      {warning ? (
        <p className="notice" role="alert">
          {warning}
        </p>
      ) : !rows.length ? (
        <>
          <p className="pyr-instruction">
            Your first complete pyramid will appear here with a score for every
            note. Previews don’t count.
          </p>
          <a className="primary" href="#pyramids">
            Choose a pyramid
          </a>
        </>
      ) : (
        <>
          <p className="pyr-instruction">
            Open a score to compare it with your previous try on the same notes
            and settings.
          </p>
          <label className="pyr-select">
            <span>Pattern</span>
            <select
              aria-label="Filter by pattern"
              value={filter}
              onChange={(e) => {
                setFilter(e.target.value as Pattern | "all");
                setLimit(20);
              }}
            >
              <option value="all">All patterns</option>
              {patterns.map((id) => (
                <option key={id} value={id}>
                  {PATTERNS[id].label}
                </option>
              ))}
            </select>
            <ChevronDown size={18} />
          </label>
          <ResultList
            rows={visible.slice(0, limit)}
            history={rows}
            range={range}
            onSelect={onSelect}
          />
          {visible.length > limit && (
            <button
              className="secondary"
              onClick={() => setLimit((n) => n + 20)}
            >
              Show older results
            </button>
          )}
        </>
      )}
    </main>
  );
}
