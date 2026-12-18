import { useState, type ReactNode } from "react";
import {
  ArrowLeft,
  ChartNoAxesCombined,
  ChevronDown,
  ChevronRight,
  Mic,
  RepeatLine,
  RotateCcw,
} from "../components/Icons";
import {
  groupsOf,
  linesLabel,
  lineLabel,
  type Song,
  type SongFile,
} from "./model";
import {
  averageMetrics,
  configKey,
  describeSetup,
  readScores,
  sectionAttempts,
  type Outcome,
  type SongAttempt,
  type SongMetrics,
} from "./progress";

const prettyTime = (date: string) =>
  new Date(date).toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
const metrics: Record<keyof SongMetrics, [string, string, string]> = {
  score: ["Score", "", "Higher is better. Each note carries equal weight."],
  accuracyCents: [
    "Pitch error",
    "¢",
    "Lower is better. 100 cents is one semitone.",
  ],
  coverage: [
    "Voice coverage",
    "%",
    "How much of the expected singing time had a clear pitch.",
  ],
  inTune: [
    "Within 50¢",
    "%",
    "How often you were within half a semitone of the target.",
  ],
  onsetCents: [
    "Note starts",
    "¢",
    "Average pitch error in the first 250 ms of each note. Lower is better.",
  ],
  stabilityCents: [
    "Pitch variation",
    "¢",
    "Lower means a steadier voice within each note.",
  ],
};
const delta = (before: number, current: number) =>
  current === before
    ? "±0"
    : (current > before ? "+" : "−") +
      Math.abs(current - before)
        .toFixed(1)
        .replace(/\.0$/, "");
export const subjectOf = (kind: "line" | "section", id: number) =>
  kind + "-" + id;
export function selectedLines(song: Song, subject?: string) {
  const match = /^(line|section)-(\d+)$/.exec(subject || "");
  if (!match) return null;
  const id = Number(match[2]);
  if (!song.lines[id]) return null;
  return match[1] === "line"
    ? [id]
    : song.lines
        .filter((l) => l.section === song.lines[id].section)
        .map((l) => l.id);
}

function Trend({
  rows,
  children,
}: {
  rows: SongAttempt[];
  children: ReactNode;
}) {
  const [metric, setMetric] = useState<keyof SongMetrics>("score");
  const [title, unit, help] = metrics[metric],
    lower = unit === "¢";
  const shown = rows.slice(-20),
    last = shown.at(-1)!;
  const top = lower
    ? Math.max(
        20,
        Math.ceil(Math.max(...shown.map((r) => r[metric])) / 10) * 10,
      )
    : 100;
  const points = shown.map((r, i) => ({
    x: shown.length === 1 ? 150 : 9 + (i * 282) / (shown.length - 1),
    y: 113 - (r[metric] * 104) / top,
  }));
  const path = points.map((p) => p.x + "," + p.y).join(" ");
  const best = rows.reduce(
    (v, r) => (lower ? Math.min(r[metric], v) : Math.max(r[metric], v)),
    rows[0][metric],
  );
  const [limit, setLimit] = useState(12);
  const display = (value: number) =>
    lower && value > 100 ? Math.round(value) : Math.round(value * 10) / 10;
  const diff = last[metric] - rows[0][metric];
  const change =
    Math.abs(diff) > 100
      ? delta(0, Math.round(diff))
      : delta(rows[0][metric], last[metric]);
  return (
    <>
      <section className="song-trend" aria-label="Progress chart">
        <label>
          <span>Measurement</span>
          <span className="metric-picker">
            {title}
            <ChevronDown size={16} />
            <select
              aria-label="Measurement"
              className="song-select"
              value={metric}
              onChange={(e) => setMetric(e.target.value as keyof SongMetrics)}
            >
              {Object.entries(metrics).map(([k, [name]]) => (
                <option key={k} value={k}>
                  {name}
                </option>
              ))}
            </select>
          </span>
        </label>
        <div
          className={
            lower && Math.max(last[metric], best, Math.abs(diff)) > 99
              ? "trend-stats compact"
              : "trend-stats"
          }
        >
          <span>
            Latest
            <strong>
              {display(last[metric])}
              {unit}
            </strong>
          </span>
          <span>
            Best
            <strong>
              {display(best)}
              {unit}
            </strong>
          </span>
          <span>
            Since first<strong>{rows.length > 1 ? change + unit : "—"}</strong>
          </span>
        </div>
        {last.chart === 1 && (
          <p className="trend-baseline">
            These scores used the band arrangement. New attempts with piano have
            their own trend.
          </p>
        )}
        {shown.length === 1 && last.chart !== 1 && (
          <p className="trend-baseline">
            First score saved. Sing this part again with the same settings to
            see your trend.
          </p>
        )}
        {shown.length > 1 && (
          <>
            <div className="trend-plot">
              <span>
                {top}
                {unit}
              </span>
              <span>0</span>
              <svg
                viewBox="0 0 300 122"
                role="img"
                aria-label={
                  title +
                  " in order, " +
                  shown.map((r) => r[metric] + unit).join(", ")
                }
              >
                <defs>
                  <linearGradient id="tint" x1="0" x2="0" y1="0" y2="1">
                    <stop stopColor="#92dfc5" stopOpacity=".4" />
                    <stop offset="100%" stopColor="#92dfc5" stopOpacity=".02" />
                  </linearGradient>
                </defs>
                {[9, 35, 61, 87, 113].map((y) => (
                  <path
                    key={y}
                    d={"M0 " + y + "h300"}
                    stroke="#ffffff28"
                    strokeDasharray="3 4"
                  />
                ))}
                <polygon
                  points={"9,113 " + path + " 291,113"}
                  fill="url(#tint)"
                />
                <polyline
                  points={path}
                  fill="none"
                  stroke="#90e4c9"
                  strokeWidth="2.8"
                  strokeLinejoin="round"
                />
                {points.map((p, i) => (
                  <circle
                    key={i}
                    cx={p.x}
                    cy={p.y}
                    r={i === points.length - 1 ? 5 : 3.5}
                    stroke="#24363c"
                    strokeWidth="1.5"
                    fill={i === points.length - 1 ? "#ffd291" : "#90e4c9"}
                  />
                ))}
              </svg>
            </div>
            <div className="trend-dates">
              <span>
                {shown.length === rows.length
                  ? "First"
                  : "Last " + shown.length + " attempts"}
              </span>
              <span>Latest</span>
            </div>
          </>
        )}
        <p>{help}</p>
      </section>
      {children}
      <div className="song-ledger">
        <h2>
          {rows.length} {rows.length === 1 ? "attempt" : "attempts"}
        </h2>
        {rows
          .slice(-limit)
          .reverse()
          .map((r) => (
            <details key={r.take + ":" + r.order}>
              <summary>
                <time dateTime={r.date}>{prettyTime(r.date)}</time>
                <strong>
                  {r[metric]}
                  {unit}
                </strong>
                <ChevronRight size={17} />
              </summary>
              <Readings row={r} />
            </details>
          ))}
        {rows.length > limit && (
          <button className="book-link" onClick={() => setLimit(limit + 12)}>
            Show earlier attempts
          </button>
        )}
      </div>
    </>
  );
}
function Readings({ row }: { row: SongMetrics }) {
  return (
    <dl className="song-readings">
      {(Object.keys(metrics) as (keyof SongMetrics)[]).map((k) => (
        <div key={k}>
          <dt>{metrics[k][0]}</dt>
          <dd>
            {row[k]}
            {metrics[k][1]}
          </dd>
        </div>
      ))}
    </dl>
  );
}
function historyRoute(back: string, part: string) {
  window.history.replaceState(null, "", back + "/history/" + part);
}
export function SongProgress({
  file,
  initial,
}: {
  file: SongFile;
  initial?: string;
}) {
  const song = file.song,
    groups = groupsOf(song);
  const [{ rows, warning }] = useState(readScores);
  const history = rows.filter((r) => r.song === song.id);
  const full = sectionAttempts(song, history);
  const latest = history.at(-1);
  const [subject, setSubject] = useState(() =>
    selectedLines(song, initial)
      ? initial!
      : subjectOf("line", latest?.line ?? song.initial[0]),
  );
  const [config, setConfig] = useState("");
  const selected = selectedLines(song, subject)!;
  const line = song.lines[selected[0]],
    all = subject.startsWith("section");
  const attempts = all
    ? full.filter((s) => s.section === line.section)
    : history.filter((r) => r.line === line.id);
  const settings = [
    ...new Map([...attempts].reverse().map((r) => [configKey(r), r])).values(),
  ];
  const selectedKey =
    settings.find((r) => configKey(r) === config) ?? attempts.at(-1);
  const comparisons = selectedKey
    ? attempts.filter((r) => configKey(r) === configKey(selectedKey))
    : [];
  const back = "#songs/" + song.id;
  const recentLines = new Map(history.map((r) => [r.line, r.score]));
  const recentSections = new Map(full.map((s) => [s.section, s.score]));
  const label = (r: SongAttempt) =>
    describeSetup(song, r) +
    (r.sync ? " · Calibrated " + r.sync.slice(0, 4) : "");
  const suffix = (n?: number) => (n === undefined ? "" : " · " + n + "/100");
  const practice = (
    <a
      className="book-primary practise-selected"
      href={
        back +
        "/practise/" +
        subject +
        (selectedKey ? "/" + encodeURIComponent(configKey(selectedKey)) : "")
      }
    >
      <Mic size={18} />
      Practise this {all ? "section" : "line"}
    </a>
  );
  return (
    <main className="song-paper song-progress">
      <header className="book-head">
        <a href={back}>
          <ArrowLeft size={18} />
          {song.name}
        </a>
        <a href="#songs">Songs</a>
      </header>
      <h1>Progress</h1>
      {warning && <p role="alert">{warning}</p>}
      <label className="part-selector">
        <span>
          <small>{all ? "Whole section" : lineLabel(song, line.id)}</small>
          {all ? line.section : line.title}
        </span>
        <ChevronDown size={21} />
        <select
          aria-label="Song part"
          className="song-select"
          value={subject}
          onChange={(e) => {
            const part = e.target.value;
            setSubject(part);
            setConfig("");
            historyRoute(back, part);
          }}
        >
          {groups.map((g) => (
            <optgroup label={g.name} key={g.name}>
              <option value={subjectOf("section", g.lines[0].id)}>
                {g.name} · Whole section{suffix(recentSections.get(g.name))}
              </option>
              {g.lines.map((l, i) => (
                <option value={subjectOf("line", l.id)} key={l.id}>
                  {g.name} · {i + 1}. {l.title}
                  {suffix(recentLines.get(l.id))}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
      </label>
      {all && (
        <p className="book-explain">
          Only complete sections sung in order count here. Individual lines have
          their own scores.
        </p>
      )}
      {comparisons.length && selectedKey ? (
        <>
          <div className="series-controls">
            {settings.length > 1 ? (
              <label className="setup-selector">
                <span>Compare like for like</span>
                <strong>
                  {label(selectedKey)} <ChevronDown size={17} />
                </strong>
                <select
                  className="song-select"
                  aria-label="Compare like for like"
                  value={configKey(selectedKey)}
                  onChange={(e) => setConfig(e.target.value)}
                >
                  {settings.map((r) => (
                    <option key={configKey(r)} value={configKey(r)}>
                      {label(r)}
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <p>{label(selectedKey)}</p>
            )}
          </div>
          <Trend key={subject + configKey(selectedKey)} rows={comparisons}>
            {practice}
          </Trend>
        </>
      ) : (
        <div className="book-empty">
          <ChartNoAxesCombined size={35} />
          <h2>{all ? "No complete takes yet" : "No scores yet"}</h2>
          <p>
            Sing {all ? "this whole section" : "this line"} with the microphone
            to save your first score.
          </p>
        </div>
      )}
      {!comparisons.length && practice}
    </main>
  );
}

export function Results({
  song,
  outcomes,
  warning,
  again,
  edit,
  retry,
}: {
  song: Song;
  outcomes: Outcome[];
  warning: string;
  again: () => void;
  edit: () => void;
  retry: (line: number) => void;
}) {
  const saved = outcomes.flatMap((o) => (o.result ? [o.result] : []));
  const full = sectionAttempts(song, saved),
    avg = saved.length ? averageMetrics(saved) : null;
  const history = "#songs/" + song.id + "/history/";
  const missing = outcomes.length - saved.length;
  return (
    <main className="song-paper song-results">
      <header className="book-head">
        <a href="#songs">
          <ArrowLeft size={18} />
          Songs
        </a>
        <a
          href={
            history +
            subjectOf(
              "line",
              saved.at(-1)?.line ??
                outcomes[0]?.part.line.id ??
                song.initial[0],
            )
          }
        >
          <ChartNoAxesCombined size={18} />
          Progress
        </a>
      </header>
      <div className="song-summary">
        <div>
          <p>{song.name}</p>
          <h1>
            {avg
              ? saved.length === 1
                ? "Line score"
                : "Average score"
              : "No clear voice"}
          </h1>
          {avg && (
            <p>
              {linesLabel(saved.length)} scored · {avg.accuracyCents}¢ avg.
              error
            </p>
          )}
        </div>
        {avg && (
          <strong>
            {avg.score}
            <small>/100</small>
          </strong>
        )}
      </div>
      {warning && <p role="alert">{warning}</p>}
      {missing > 0 && (
        <p className="book-explain">
          Not enough voice for {linesLabel(missing)}. These attempts don’t
          count. Check your mic and sing close to the phone.
        </p>
      )}
      <div className="book-duo">
        <button className="book-soft" onClick={edit}>
          Choose lines
        </button>
        <button className="book-primary" onClick={again}>
          <RotateCcw size={17} />
          Sing again
        </button>
      </div>
      {full.length > 0 && (
        <section className="full-takes">
          <h2>Complete sections</h2>
          {full.map((r, i) => (
            <a
              href={history + subjectOf("section", r.line)}
              key={r.take + "-" + r.order}
            >
              {r.section}
              {full.filter((a) => a.section === r.section).length > 1 && (
                <small>
                  Take{" "}
                  {
                    full.slice(0, i + 1).filter((a) => a.section === r.section)
                      .length
                  }
                </small>
              )}
              <strong>{r.score}</strong>
              <ChevronRight size={17} />
            </a>
          ))}
        </section>
      )}
      <section className="scored-lines">
        <h2>Line by line</h2>
        {outcomes.some((o) => o.before) && (
          <p className="book-explain">
            Changes are against your last score for this line with the same
            settings.
          </p>
        )}
        {outcomes.map(({ part, result, take, before }) => (
          <details key={take + ":" + part.order}>
            <summary>
              <span>
                <small>{lineLabel(song, part.line.id)}</small>
                {part.line.title}
              </span>
              <span>
                <b>{result?.score ?? "—"}</b>
                {result && before && (
                  <small className={result.score < before.score ? "lower" : ""}>
                    {delta(before.score, result.score)}
                  </small>
                )}
              </span>
              <ChevronRight size={17} />
            </summary>
            {result ? (
              <Readings row={result} />
            ) : (
              <p>Not enough voice to score this line.</p>
            )}
            <div className="book-duo">
              <button className="book-soft" onClick={() => retry(part.line.id)}>
                <RepeatLine size={17} />
                Retry line
              </button>
              <a
                href={history + subjectOf("line", part.line.id)}
                className="book-link"
              >
                View progress
              </a>
            </div>
          </details>
        ))}
      </section>
      <details className="book-details">
        <summary>How scoring works</summary>
        <p>
          Each note counts equally. Pitch accuracy carries 70%, steadiness 15%
          and the start of the note 15%. Missed singing time reduces the score.
          Rests and the listening pass are excluded.
        </p>
        <p>
          “Within 50¢” shows how much of the expected singing time was within
          half a semitone. Accuracy rewards getting closer to the exact pitch.
          An octave away counts as a different note. Only clearly detected
          attempts are saved.
        </p>
      </details>
    </main>
  );
}
