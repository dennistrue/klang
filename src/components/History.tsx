import { exactHistoryKey } from "../core/evidence";
import { lessonLabel, SKILL_STEPS, type SkillStep } from "../core/curriculum";
import { useMemo, useState } from "react";
import { durationLabel, timeOnTarget } from "../core/feedback";
import { MATCH_SECONDS } from "../core/pitchGoal";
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
  matchedSeconds: { label: "On target", unit: "s", lower: false },
  accuracyCents: { label: "Accuracy", unit: " ct", lower: true },
  stabilityCents: { label: "Stability", unit: " ct", lower: true },
  onsetCents: { label: "Onset", unit: " ct", lower: true },
  coverage: { label: "Coverage", unit: " %", lower: false },
};
type Metric = keyof typeof metricInfo;
export const fmt = (n: number | null) =>
  n === null ? "—" : Math.round(n).toString();
function cellValue(a: Attempt, metric: Metric) {
  if (metric === "matchedSeconds") {
    const time = timeOnTarget(a);
    return time === undefined ? "—" : durationLabel(time);
  }
  const value = a.metrics[metric];
  if (value === null) return "—";
  return (
    fmt(metric === "coverage" ? value * 100 : value) +
    (metric === "score" ? " / 100" : metricInfo[metric].unit)
  );
}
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
  // A measured challenge has a long comparison key. Index it once per
  // result, instead of serializing the whole history for each menu option.
  const { all, exact, varied, latest } = useMemo(() => {
    const all = history
      .filter(
        (a) =>
          a.exerciseId === exercise &&
          (!lesson || a.practice?.curriculum?.step === lesson.id),
      )
      .sort((a, b) => Date.parse(a.date) - Date.parse(b.date));
    const exact = new Map<string, Attempt[]>(),
      varied = new Map<string, Attempt[]>();
    const add = (groups: Map<string, Attempt[]>, key: string, a: Attempt) => {
      const list = groups.get(key);
      if (list) list.push(a);
      else groups.set(key, [a]);
    };
    let latest = "";
    for (const a of all) {
      const sequence = exactHistoryKey(a),
        mix = variedHistoryKey(a);
      add(exact, sequence, a);
      if (mix) add(varied, mix, a);
      latest = mix ?? sequence;
    }
    return { all, exact, varied, latest };
  }, [history, exercise, lesson]);
  const selected = exact.has(key) || varied.has(key) ? key : latest;
  const overview = varied.has(selected);
  const attempts = varied.get(selected) ?? exact.get(selected) ?? [];
  const hasGame = attempts.some((a) => a.game);
  const showTime = attempts.some(
    (a) =>
      timeOnTarget(a) !== undefined &&
      ["match-1", "support-1"].includes(a.practice?.curriculum?.step ?? ""),
  );
  const active = metric === "matchedSeconds" && !showTime ? "score" : metric;
  const others = (Object.keys(metricInfo) as Metric[]).filter(
    (m) => m !== active && (showTime || m !== "matchedSeconds"),
  );
  const timed = active === "matchedSeconds";
  const info = metricInfo[active];
  const format = (n: number | null) =>
    timed && n !== null ? Number(n.toFixed(2)).toString() : fmt(n);
  const values = attempts.map((a) =>
    active === "matchedSeconds"
      ? (timeOnTarget(a) ?? null)
      : a.metrics[active] === null
        ? null
        : a.metrics[active]! * (active === "coverage" ? 100 : 1),
  );
  const max = timed
    ? (attempts[0]?.evidence?.targets[0].duration ?? 3)
    : active === "score" || active === "coverage"
      ? 100
      : Math.max(50, ...values.filter((v): v is number => v !== null));
  const ticks =
    timed && Number.isInteger(max) && max <= 5
      ? Array.from({ length: max + 1 }, (_, i) => i / max)
      : [0, 0.25, 0.5, 0.75, 1];
  const chartY = (fraction: number) => 158 - fraction * 138;
  const points = values.map((v, i) =>
    v === null
      ? null
      : {
          x: values.length === 1 ? 206 : 46 + (i / (values.length - 1)) * 320,
          y: chartY(v / max),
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
            value={selected}
            onChange={(e) => setKey(e.target.value)}
            disabled={!exact.size}
          >
            {!exact.size && <option>No attempts yet</option>}
            {[...varied].map(([k, [a]]) => {
              return (
                <option key={k} value={k}>
                  Varied practice · {noteName(a.practice!.range.low)}–
                  {noteName(a.practice!.range.high)} ·{" "}
                  {a.evidence ? "Measured" : "Legacy"} · series{" "}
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
            {[...exact].map(([k, [a]]) => {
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
      <div className={`metric-tabs ${showTime ? "with-target-time" : ""}`}>
        {Object.entries(metricInfo)
          .filter(([m]) => showTime || m !== "matchedSeconds")
          .map(([m, i]) => (
            <button
              key={m}
              className={active === m ? "selected" : ""}
              aria-pressed={active === m}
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
                ? `${format(average(recent))}${info.unit}`
                : attempts.length
                  ? "No measurement yet"
                  : "Your first note starts here"}
              {recent.length > 0 && (
                <small>
                  {" "}
                  {recent.length === 1
                    ? "1 measured attempt"
                    : `Average of ${recent.length} recent attempts`}
                </small>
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
              {format(change)}
              {info.unit}
            </span>
          )}
        </div>
        {attempts.length ? (
          <>
            <svg
              viewBox="0 0 380 200"
              role="img"
              aria-label={`${info.label} over ${attempts.length} attempts`}
            >
              <g>
                {ticks.map((f) => (
                  <g key={f}>
                    <line
                      x1="46"
                      x2="366"
                      y1={chartY(f)}
                      y2={chartY(f)}
                      stroke="var(--line)"
                      strokeDasharray="3 5"
                    />
                    <text
                      x="38"
                      y={chartY(f) + 4}
                      textAnchor="end"
                      className="axis-label"
                    >
                      {format(f * max)}
                    </text>
                  </g>
                ))}
              </g>
              {timed && (
                <line
                  x1="46"
                  x2="366"
                  y1={chartY(MATCH_SECONDS / max)}
                  y2={chartY(MATCH_SECONDS / max)}
                  className="history-goal-line"
                />
              )}
              <path
                d={path}
                stroke="var(--accent)"
                strokeWidth="2"
                fill="none"
              />
              {points.map(
                (p, i) =>
                  p && (
                    <circle
                      key={i}
                      cx={p.x}
                      cy={p.y}
                      r={points.length > 50 ? 1.7 : 3.5}
                      fill="var(--accent)"
                    >
                      <title>
                        {new Date(attempts[i].date).toLocaleString("en-GB")}:{" "}
                        {format(values[i])}
                        {info.unit}
                      </title>
                    </circle>
                  ),
              )}
              {attempts.length === 1 ? (
                <text
                  x="206"
                  y="188"
                  textAnchor="middle"
                  className="axis-label"
                >
                  First attempt
                </text>
              ) : (
                <>
                  <text x="46" y="188" className="axis-label">
                    First attempt
                  </text>
                  <text x="366" y="188" textAnchor="end" className="axis-label">
                    Latest attempt
                  </text>
                </>
              )}
            </svg>
            <p className="chart-note">
              {timed
                ? "The dashed line marks 1 second within half a semitone for bronze. Gaps mean no measurement."
                : info.lower
                  ? "Lower is better. 100 cents equals one semitone."
                  : "Higher is better."}{" "}
              {overview
                ? "These tasks vary in difficulty. Choose one sequence for a direct comparison."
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
        <h2 id="history-attempts">All attempts</h2>
        <span>
          {attempts.length}{" "}
          {overview ? "in varied practice" : "in this sequence"}
        </span>
      </div>
      {attempts.length > 0 ? (
        <div
          className="table-scroll"
          key={selected + active}
          role="region"
          aria-labelledby="history-attempts"
          tabIndex={0}
        >
          <table>
            <thead>
              <tr>
                <th>Date</th>
                <th className="chosen-metric">{info.label}</th>
                {overview && <th>Notes</th>}
                {others.map((m) => (
                  <th key={m}>{metricInfo[m].label}</th>
                ))}
                {hasGame && <th>Game measurements</th>}
              </tr>
            </thead>
            <tbody>
              {[...attempts].reverse().map((a) => (
                <tr key={a.id}>
                  <td>
                    <time dateTime={a.date}>
                      {new Date(a.date).toLocaleDateString("en-GB", {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                      })}
                      <small>
                        {new Date(a.date).toLocaleTimeString("en-GB", {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </small>
                    </time>
                  </td>
                  <td className="chosen-metric">{cellValue(a, active)}</td>
                  {overview && <td className="history-notes">{a.notes}</td>}
                  {others.map((m) => (
                    <td key={m}>{cellValue(a, m)}</td>
                  ))}
                  {hasGame && (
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
