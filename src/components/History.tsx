import { useState } from "react";
import {
  ArrowUpRight,
  ChartNoAxesCombined,
  ArrowDownRight,
} from "lucide-react";
import { variedHistoryKey } from "../core/practice";
import { EXERCISES, noteName } from "../core/exercises";
import type { Attempt } from "../core/storage";
const metricInfo = {
  score: { label: "Score", unit: "", lower: false },
  accuracyCents: { label: "Præcision", unit: " ct", lower: true },
  stabilityCents: { label: "Stabilitet", unit: " ct", lower: true },
  onsetCents: { label: "Toneansats", unit: " ct", lower: true },
  coverage: { label: "Tonedækning", unit: " %", lower: false },
};
type Metric = keyof typeof metricInfo;
export const fmt = (n: number | null) =>
  n === null ? "—" : Math.round(n).toString();
export function History({
  history,
  initialExercise = "match",
}: {
  history: Attempt[];
  initialExercise?: string;
}) {
  const [exercise, setExercise] = useState(initialExercise),
    [key, setKey] = useState(""),
    [metric, setMetric] = useState<Metric>("score");
  const all = history.filter((a) => a.exerciseId === exercise),
    groups = [...new Set(all.map((a) => a.key))],
    variedGroups = [
      ...new Set(all.map(variedHistoryKey).filter((k): k is string => !!k)),
    ];
  const latest = all.at(-1);
  const selected = [...groups, ...variedGroups].includes(key)
    ? key
    : latest
      ? variedHistoryKey(latest) || latest.key
      : undefined;
  const overview = !!selected && variedGroups.includes(selected);
  const attempts = all.filter((a) =>
    overview ? variedHistoryKey(a) === selected : a.key === selected,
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
          <h1>Din udvikling</h1>
          <p>Score og målinger over tid.</p>
        </div>
      </div>
      <div className="history-controls">
        <label>
          Øvelse
          <select
            value={exercise}
            onChange={(e) => {
              setExercise(e.target.value);
              setKey("");
            }}
          >
            {EXERCISES.map((e) => (
              <option key={e.id} value={e.id}>
                {e.title}
              </option>
            ))}
          </select>
        </label>
        <label>
          Toneforløb
          <select
            value={selected || ""}
            onChange={(e) => setKey(e.target.value)}
            disabled={!groups.length}
          >
            {!groups.length && <option>Ingen forsøg endnu</option>}
            {variedGroups.map((k) => {
              const a = all.find((a) => variedHistoryKey(a) === k)!;
              return (
                <option key={k} value={k}>
                  Varieret træning · {noteName(a.practice!.range.low)}–
                  {noteName(a.practice!.range.high)} · serie{" "}
                  {a.practice!.generator} · målemetode {a.version}
                  {a.practice?.curriculum
                    ? ` · niveau ${a.practice.curriculum.tier}`
                    : ""}
                  {a.monitoring ? " · medhør" : ""}
                  {a.visualFeedback === "after" ? " · uden pitchvisning" : ""}
                  {a.sync?.enabled
                    ? ` · synk ${new Date(a.sync.savedAt).toLocaleString("da-DK")}`
                    : ""}
                </option>
              );
            })}
            {groups.map((k) => {
              const a = all.find((a) => a.key === k)!;
              return (
                <option key={k} value={k}>
                  {a.notes} · målemetode {a.version}
                  {a.practice?.curriculum
                    ? ` · niveau ${a.practice.curriculum.tier}`
                    : ""}
                  {a.monitoring ? " · medhør" : ""}
                  {a.visualFeedback === "after" ? " · uden pitchvisning" : ""}
                  {a.sync?.enabled
                    ? ` · synk ${new Date(a.sync.savedAt).toLocaleString("da-DK", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}`
                    : ""}
                </option>
              );
            })}
          </select>
        </label>
      </div>
      {attempts[0]?.sync?.enabled && (
        <p className="history-sync-note">
          Lydsynk: lytning {attempts[0].sync.playbackMs} ms · sang{" "}
          {attempts[0].sync.captureOutputMs} ms · mikrofon{" "}
          {attempts[0].sync.inputMeasured
            ? `${attempts[0].sync.inputMs} ms`
            : "ikke målt"}
          . Kun forsøg med denne kalibrering vises sammen.
        </p>
      )}
      {new Set(all.map((a) => a.version)).size > 1 && (
        <p className="chart-note">
          Lydmålingen er forbedret. Ældre og nye forsøg vises hver for sig, så
          en teknisk rettelse ikke ligner et fremskridt i din sang.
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
                : "Din første tone starter her"}
              {recent.length > 0 && (
                <small> seneste {recent.length} forsøg</small>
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
              aria-label={`${info.label} over ${attempts.length} forsøg`}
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
                        {new Date(attempts[i].date).toLocaleString("da-DK")}:{" "}
                        {fmt(values[i])}
                        {info.unit}
                      </title>
                    </circle>
                  ),
              )}
              <text x="45" y="210" className="axis-label">
                Første forsøg
              </text>
              <text x="655" y="210" textAnchor="end" className="axis-label">
                Seneste forsøg
              </text>
            </svg>
            <p className="chart-note">
              {info.lower
                ? "Lavere er bedre. 100 cents svarer til én halvtone."
                : "Højere er bedre."}{" "}
              {overview
                ? "Varierende toner og forløb, samme øvelsestype, register og måleindstillinger. Kurven viser en tendens; opgaverne er ikke lige svære. Brug Faste forløb til sammenligning på ens opgaver."
                : "Samme øvelse, toner, varighed og målemetode."}{" "}
              {change !== null
                ? "Ændringen sammenligner de første 5 med de seneste 5 forsøg."
                : ""}
            </p>
          </>
        ) : (
          <div className="empty-chart">
            <ChartNoAxesCombined size={44} strokeWidth={1} />
            <p>Her får dine fremskridt en kurve.</p>
            <span>Gennemfør øvelsen for at se dit første resultat.</span>
          </div>
        )}
      </div>
      <div className="section-title">
        <h2>Alle forsøg</h2>
        <span>
          {attempts.length}{" "}
          {overview ? "i varieret træning" : "i dette toneforløb"}
        </span>
      </div>
      {attempts.length > 0 ? (
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Dato</th>
                {overview && <th>Toner</th>}
                <th>Score</th>
                <th>Præcision</th>
                <th>Stabilitet</th>
                <th>Ansats</th>
                <th>Dækning</th>
              </tr>
            </thead>
            <tbody>
              {[...attempts].reverse().map((a) => (
                <tr key={a.id}>
                  <td>
                    {new Date(a.date).toLocaleString("da-DK", {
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
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="muted">
          Din historik gemmes lokalt, når du afslutter et forsøg.
        </p>
      )}
    </section>
  );
}
