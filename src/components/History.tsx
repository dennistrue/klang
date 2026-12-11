import { exactHistoryKey } from "../core/evidence";
import { lessonLabel, SKILL_STEPS, type SkillStep } from "../core/curriculum";
import { useState } from "react";
import { ArrowUpRight, ChartNoAxesCombined, ArrowDownRight } from "./Icons";
import { variedHistoryKey } from "../core/practice";
import { EXERCISES, noteName } from "../core/exercises";
import type { Attempt } from "../core/storage";
import { GAME_IDS, gameExercise } from "../core/games";
import { GameMeasurements } from "./GameStage";
const activeExerciseIds = new Set(SKILL_STEPS.map((step) => step.exerciseId));
const historyExercises = [
  ...EXERCISES,
  ...GAME_IDS.map((format) => gameExercise(format, 1)),
];
const metricInfo = {
  score: { label: "Score", unit: "", lower: false },
  accuracyCents: { label: "Accuracy", unit: " ct", lower: true },
  stabilityCents: { label: "Stability", unit: " ct", lower: true },
  onsetCents: { label: "Onset", unit: " ct", lower: true },
  coverage: { label: "Coverage", unit: " %", lower: false },
};
type Metric = keyof typeof metricInfo;
export const fmt = (n: number | null) =>
  n === null ? "—" : Math.round(n).toString();
export function History({
  history,
  initialExercise = "match",
  lesson,
}: {
  history: Attempt[];
  initialExercise?: string;
  lesson?: SkillStep;
}) {
  const [exercise, setExercise] = useState(initialExercise),
    [key, setKey] = useState(""),
    [metric, setMetric] = useState<Metric>("score");
  const all = history
      .filter(
        (a) =>
          a.exerciseId === exercise &&
          (!lesson || a.practice?.curriculum?.step === lesson.id),
      )
      .sort((a, b) => Date.parse(a.date) - Date.parse(b.date)),
    groups = [...new Set(all.map(exactHistoryKey))],
    variedGroups = [
      ...new Set(all.map(variedHistoryKey).filter((k): k is string => !!k)),
    ];
  const latest = all.at(-1);
  const selected = [...groups, ...variedGroups].includes(key)
    ? key
    : latest
      ? variedHistoryKey(latest) || exactHistoryKey(latest)
      : undefined;
  const overview = !!selected && variedGroups.includes(selected);
  const attempts = all.filter((a) =>
    overview
      ? variedHistoryKey(a) === selected
      : exactHistoryKey(a) === selected,
  );
  const info = metricInfo[metric],
    val = (a: Attempt) =>
      a.metrics[metric] === null
        ? null
        : a.metrics[metric]! * (metric === "coverage" ? 100 : 1);
  const values = attempts.map(val),
    max =
      metric === "score" || metric === "coverage"
        ? 100
        : Math.max(50, ...values.filter((v): v is number => v !== null));
  const points = values.map((v, i) =>
    v === null
      ? null
      : {
          x: 45 + (i / Math.max(1, values.length - 1)) * 610,
          y: 180 - (v / max) * 150,
        },
  );
  let path = "";
  points.forEach((p, i) => {
    if (p) path += `${i === 0 || !points[i - 1] ? "M" : "L"}${p.x},${p.y} `;
  });
  const recent = values.slice(-5).filter((v): v is number => v !== null),
    first = values.slice(0, 5).filter((v): v is number => v !== null);
  const average = (a: number[]) => a.reduce((s, n) => s + n, 0) / a.length;
  const change =
    attempts.length >= 10 && recent.length && first.length
      ? average(recent) - average(first)
      : null;
  return (
    <section className="history-page">
      <div className="section-heading">
        <div>
          <h1>{lesson ? lessonLabel(lesson) : "Your progress"}</h1>
          <p>Scores and measurements over time.</p>
        </div>
      </div>
      <div className="history-controls">
        {!lesson && (
          <label>
            Exercise
            <select
              value={exercise}
              onChange={(e) => {
                setExercise(e.target.value);
                setKey("");
              }}
            >
              {historyExercises
                .filter(
                  (e) =>
                    !e.id.startsWith("game-") ||
                    activeExerciseIds.has(e.id) ||
                    history.some((a) => a.exerciseId === e.id),
                )
                .map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.title}
                    {e.id.startsWith("game-") && !activeExerciseIds.has(e.id)
                      ? " (archived)"
                      : ""}
                  </option>
                ))}
            </select>
          </label>
        )}
        <label>
          Sequence
          <select
            value={selected || ""}
            onChange={(e) => setKey(e.target.value)}
            disabled={!groups.length}
          >
            {!groups.length && <option>No attempts yet</option>}
            {variedGroups.map((k) => {
              const a = all.find((a) => variedHistoryKey(a) === k)!;
              return (
                <option key={k} value={k}>
                  {a.evidence ? "Measured" : "Legacy"} · Varied practice ·{" "}
                  {noteName(a.practice!.range.low)}–
                  {noteName(a.practice!.range.high)} · series{" "}
                  {a.practice!.generator} · scoring method {a.version}
                  {a.practice?.curriculum
                    ? ` · level ${a.practice.curriculum.tier}`
                    : ""}
                  {a.evidence?.sound === "sine" ? " · sine tone" : ""}
                  {a.monitoring ? " · monitoring" : ""}
                  {a.visualFeedback === "after"
                    ? " · without pitch display"
                    : ""}
                  {a.sync?.enabled
                    ? ` · sync ${new Date(a.sync.savedAt).toLocaleString("en-GB")}`
                    : ""}
                </option>
              );
            })}
            {groups.map((k, index) => {
              const a = all.find((a) => exactHistoryKey(a) === k)!;
              return (
                <option key={k} value={k}>
                  {a.evidence ? "Measured" : "Legacy"} · {a.notes} · scoring
                  method {a.version}
                  {a.practice?.curriculum
                    ? ` · level ${a.practice.curriculum.tier}`
                    : ""}
                  {a.evidence?.sound === "sine" ? " · sine tone" : ""}
                  {a.monitoring ? " · monitoring" : ""}
                  {a.visualFeedback === "after"
                    ? " · without pitch display"
                    : ""}
                  {a.sync?.enabled
                    ? ` · sync ${new Date(a.sync.savedAt).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}`
                    : ""}
                </option>
              );
            })}
          </select>
        </label>
      </div>
      {attempts.some((a) => !a.evidence) && (
        <p className="chart-note">
          Legacy measurements: full task conditions and first-take details are
          unavailable. These results remain separate from new measurements.
        </p>
      )}
      {attempts[0]?.evidence && (
        <p className="chart-note">
          Recorded settings match within this group. Actual headphone and
          microphone routing is not verified by the app.
        </p>
      )}
      {attempts[0]?.sync?.enabled && (
        <p className="history-sync-note">
          Audio sync: listening {attempts[0].sync.playbackMs} ms · singing{" "}
          {attempts[0].sync.captureOutputMs} ms · microphone{" "}
          {attempts[0].sync.inputMeasured
            ? `${attempts[0].sync.inputMs} ms`
            : "not measured"}
          . Only attempts with this calibration are shown together.
        </p>
      )}
      {new Set(all.map((a) => a.version)).size > 1 && (
        <p className="chart-note">
          Audio measurement has improved. Older and newer attempts are shown
          separately, so a technical fix does not look like an improvement in
          your singing.
        </p>
      )}
      <div className="metric-tabs">
        {Object.entries(metricInfo).map(([m, i]) => (
          <button
            key={m}
            className={metric === m ? "selected" : ""}
            aria-pressed={metric === m}
            onClick={() => setMetric(m as Metric)}
          >
            {i.label}
          </button>
        ))}
      </div>
      <div className="panel history-chart">
        <div className="chart-heading">
          <div>
            <span className="eyebrow">{info.label.toUpperCase()}</span>
            <h2>
              {recent.length
                ? `${fmt(average(recent))}${info.unit}`
                : "Your first note starts here"}
              {recent.length > 0 && (
                <small> latest {recent.length} attempts</small>
              )}
            </h2>
          </div>
          {change !== null && (
            <span className="trend">
              {change >= 0 ? (
                <ArrowUpRight size={17} />
              ) : (
                <ArrowDownRight size={17} />
              )}{" "}
              {change > 0 ? "+" : ""}
              {fmt(change)}
              {info.unit}
            </span>
          )}
        </div>
        {attempts.length ? (
          <>
            <svg
              viewBox="0 0 700 220"
              role="img"
              aria-label={`${info.label} over ${attempts.length} attempts`}
            >
              <g>
                {[0, 0.25, 0.5, 0.75, 1].map((f) => (
                  <g key={f}>
                    <line
                      x1="45"
                      x2="655"
                      y1={180 - f * 150}
                      y2={180 - f * 150}
                      stroke="var(--line)"
                      strokeDasharray="3 5"
                    />
                    <text
                      x="32"
                      y={184 - f * 150}
                      textAnchor="end"
                      className="axis-label"
                    >
                      {Math.round(f * max)}
                    </text>
                  </g>
                ))}
              </g>
              <path
                d={path}
                stroke="var(--accent)"
                strokeWidth="2.5"
                fill="none"
              />
              {points.map(
                (p, i) =>
                  p && (
                    <circle
                      key={i}
                      cx={p.x}
                      cy={p.y}
                      r="4"
                      fill="var(--accent)"
                    >
                      <title>
                        {new Date(attempts[i].date).toLocaleString("en-GB")}:{" "}
                        {fmt(values[i])}
                        {info.unit}
                      </title>
                    </circle>
                  ),
              )}
              <text x="45" y="210" className="axis-label">
                First attempt
              </text>
              <text x="655" y="210" textAnchor="end" className="axis-label">
                Latest attempt
              </text>
            </svg>
            <p className="chart-note">
              {info.lower
                ? "Lower is better. 100 cents equals one semitone."
                : "Higher is better."}{" "}
              {overview
                ? "Different notes and sequences, with the same exercise type, range and measurement settings. The chart shows a trend; tasks vary in difficulty. Use an individual sequence to compare the same recorded task."
                : attempts[0]?.evidence
                  ? "The same recorded task, timing, support and measurement settings."
                  : "Older attempts grouped by the conditions that were saved. Full task and audio conditions were not recorded."}{" "}
              {change !== null
                ? "The change compares your first 5 with your latest 5 attempts."
                : ""}
            </p>
          </>
        ) : (
          <div className="empty-chart">
            <ChartNoAxesCombined size={44} strokeWidth={1} />
            <p>This is where your progress takes shape.</p>
            <span>Complete an exercise to see your first result.</span>
          </div>
        )}
      </div>
      <div className="section-title">
        <h2>All attempts</h2>
        <span>
          {attempts.length}{" "}
          {overview ? "in varied practice" : "in this sequence"}
        </span>
      </div>
      {attempts.length > 0 ? (
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Date</th>
                {overview && <th>Notes</th>}
                <th>Score</th>
                <th>Accuracy</th>
                <th>Stability</th>
                <th>Onset</th>
                <th>Coverage</th>
                {attempts.some((a) => a.game) && <th>Game measurements</th>}
              </tr>
            </thead>
            <tbody>
              {[...attempts].reverse().map((a) => (
                <tr key={a.id}>
                  <td>
                    {new Date(a.date).toLocaleString("en-GB", {
                      day: "numeric",
                      month: "short",
                      hour: "2-digit",
                      minute: "2-digit",
                      year: "numeric",
                    })}
                  </td>
                  {overview && <td className="history-notes">{a.notes}</td>}
                  <td>
                    <strong>{a.metrics.score}</strong>
                    <span className="muted"> / 100</span>
                  </td>
                  <td>{fmt(a.metrics.accuracyCents)} ct</td>
                  <td>{fmt(a.metrics.stabilityCents)} ct</td>
                  <td>{fmt(a.metrics.onsetCents)} ct</td>
                  <td>{fmt(a.metrics.coverage * 100)} %</td>
                  {attempts.some((row) => row.game) && (
                    <td>
                      {a.game ? <GameMeasurements result={a.game} /> : "—"}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="muted">
          Your history is saved locally when you finish an attempt.
        </p>
      )}
    </section>
  );
}
