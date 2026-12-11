import type { SupportSound } from "./audioSettings";
import type { SessionCue } from "./session";
import { PREPARE_SECONDS } from "./session";
import { isAudioSync } from "./sync";
import type { AudioSync } from "./sync";
import { centsBetween, durationOf } from "./exercises";
import type { Exercise, Target } from "./exercises";
import { scoreAttempt, SCORING_VERSION } from "./scoring";
import type { Metrics, PitchFrame } from "./scoring";
import type { GameChallenge } from "./games";
import type { Attempt } from "./storage";

export type NoteEvidence = {
  metrics: Metrics;
  signedCents: number | null;
  absoluteCents: number | null;
  onsetDelaySeconds: number | null;
};
export type TakeEvidence = { metrics: Metrics; notes: NoteEvidence[] };
export type Evidence = {
  version: 1;
  scoring: {
    version: number;
    detectorVersion: number;
    settle: number;
    weights: [number, number, number];
  };
  targets: Target[];
  challenge?: GameChallenge;
  presentation: string;
  accompanied: boolean;
  sound?: SupportSound;
  monitorLevel: number;
  reference: "session" | "user-controlled";
  take: TakeEvidence;
  firstTake?: TakeEvidence;
  firstAudio?: { monitorLevel: number; sync?: AudioSync };
  schedule?: {
    reference: Target[];
    prepare: number;
    between: Target[];
    backing: Target[];
    sustainBacking: boolean;
    responseSeconds: number;
  };
};
/** Compact only the scored windows; gaps/backing are never voice coverage. */
export function scoreTargets(
  ex: Exercise,
  targets: Target[],
  frames: PitchFrame[],
) {
  let cursor = 0;
  const compact: Target[] = [],
    mapped: PitchFrame[] = [];
  for (const t of targets) {
    compact.push({ ...t, start: cursor });
    mapped.push(
      ...frames
        .filter(
          (f) =>
            Number.isFinite(f.time) &&
            f.time + 1e-8 >= t.start &&
            f.time < t.start + t.duration - 1e-8,
        )
        .map((f) => ({ ...f, time: Math.max(0, f.time - t.start) + cursor })),
    );
    cursor += t.duration;
  }
  return scoreAttempt(ex, compact, mapped);
}
export function measureTake(
  ex: Exercise,
  targets: Target[],
  frames: PitchFrame[],
): TakeEvidence {
  const notes = targets.map((t) => {
    const bins = new Map<number, number | null>();
    for (const f of frames) {
      if (
        !Number.isFinite(f.time) ||
        f.time + 1e-8 < t.start ||
        f.time >= t.start + t.duration - 1e-8
      )
        continue;
      const bin = Math.floor((f.time - t.start + 1e-8) / 0.05);
      if (!bins.has(bin))
        bins.set(
          bin,
          f.hz !== null && Number.isFinite(f.hz) && f.hz >= 65 && f.hz <= 1500
            ? centsBetween(f.hz, t.midi)
            : null,
        );
    }
    const voiced = [...bins].filter(
      (v): v is [number, number] => v[1] !== null,
    );
    const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;
    return {
      metrics: scoreTargets(ex, [t], frames),
      signedCents: voiced.length ? mean(voiced.map((v) => v[1])) : null,
      absoluteCents: voiced.length
        ? mean(voiced.map((v) => Math.abs(v[1])))
        : null,
      onsetDelaySeconds: voiced.length
        ? Math.min(...voiced.map((v) => v[0])) * 0.05
        : null,
    };
  });
  return { metrics: scoreTargets(ex, targets, frames), notes };
}
export function makeEvidence(
  ex: Exercise,
  targets: Target[],
  frames: PitchFrame[],
  options: {
    challenge?: GameChallenge;
    presentation: string;
    monitorLevel: number;
    reference: Evidence["reference"];
    firstFrames?: PitchFrame[];
    firstAudio?: Evidence["firstAudio"];
    cue?: SessionCue;
    sound?: SupportSound;
  },
): Evidence {
  return structuredClone({
    version: 1,
    scoring: {
      version: SCORING_VERSION,
      detectorVersion: 1,
      settle: ex.settle,
      weights: ex.weights,
    },
    targets,
    ...(options.challenge ? { challenge: options.challenge } : {}),
    presentation: options.presentation,
    accompanied: !!ex.accompanied,
    sound: options.cue?.sound ?? options.sound ?? "piano",
    monitorLevel: options.monitorLevel,
    reference: options.reference,
    ...(options.cue
      ? {
          schedule: {
            reference: options.cue.referenceTargets ?? targets,
            prepare: options.cue.prepareSeconds ?? PREPARE_SECONDS,
            between: options.cue.between ?? [],
            backing: options.cue.backing ?? (ex.accompanied ? targets : []),
            sustainBacking: !!options.cue.sustainBacking,
            responseSeconds: options.cue.responseSeconds ?? durationOf(targets),
          },
        }
      : {}),
    ...(options.firstAudio ? { firstAudio: options.firstAudio } : {}),
    take: measureTake(ex, targets, frames),
    ...(options.firstFrames
      ? { firstTake: measureTake(ex, targets, options.firstFrames) }
      : {}),
  });
}
// Canonical field ordering makes imported JSON independent of property order.
export function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  if (value && typeof value === "object")
    return `{${Object.entries(value)
      .filter(([, v]) => v !== undefined)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([k, v]) => `${JSON.stringify(k)}:${canonical(v)}`)
      .join(",")}}`;
  return JSON.stringify(value) ?? "null";
}
type ComparisonAttempt = Pick<
  Attempt,
  | "version"
  | "exerciseId"
  | "practice"
  | "monitoring"
  | "sync"
  | "visualFeedback"
  | "evidence"
  | "game"
  | "key"
>;
export function conditionsKey(a: ComparisonAttempt) {
  const c = a.practice?.curriculum,
    e = a.evidence;
  return canonical({
    version: a.version,
    exercise: a.exerciseId,
    range: a.practice?.range,
    generator: a.practice?.generator,
    curriculum: c
      ? {
          version: c.version,
          step: c.step,
          tier: c.tier,
          protocol: c.protocol,
          aids: c.aids,
        }
      : undefined,
    level: a.practice?.level
      ? { id: a.practice.level.id, protocol: a.practice.level.protocol }
      : undefined,
    monitoring: !!a.monitoring,
    sync: a.sync?.enabled ? a.sync : undefined,
    visual: a.visualFeedback || "full",
    evidence: e
      ? {
          version: e.version,
          scoring: e.scoring,
          presentation: e.presentation,
          accompanied: e.accompanied,
          sound: e.sound ?? "piano",
          monitorLevel: e.monitorLevel,
          reference: e.reference,
          firstAudio: e.firstAudio,
          schedule: e.schedule
            ? {
                prepare: e.schedule.prepare,
                sustainBacking: e.schedule.sustainBacking,
              }
            : undefined,
          game: e.challenge
            ? {
                version: e.challenge.version,
                format: e.challenge.format,
                tier: e.challenge.tier,
                prepare: e.challenge.prepare,
              }
            : undefined,
        }
      : "legacy",
    gameMeasurement: a.game ? (a.game.measurementVersion ?? 1) : undefined,
  });
}
export function exactHistoryKey(a: ComparisonAttempt) {
  return canonical([
    conditionsKey(a),
    a.evidence
      ? {
          targets: a.evidence.targets,
          challenge: a.evidence.challenge,
          schedule: a.evidence.schedule,
        }
      : { legacyKey: a.key, signature: a.game?.signature },
  ]);
}
const finite = (n: unknown): n is number =>
  typeof n === "number" && Number.isFinite(n);
export function validMetrics(m: Metrics): boolean {
  return (
    !!m &&
    [m.score, m.accuracy, m.stability, m.onset].every(
      (n) => finite(n) && n >= 0 && n <= 100,
    ) &&
    finite(m.coverage) &&
    m.coverage >= 0 &&
    m.coverage <= 1 &&
    [m.accuracyCents, m.stabilityCents, m.onsetCents].every(
      (n) => n === null || (finite(n) && n >= 0),
    )
  );
}
export function validEvidence(e: Evidence): boolean {
  const notes = (ts: Target[]) =>
    Array.isArray(ts) &&
    ts.length <= 20 &&
    ts.every(
      (t) =>
        !!t &&
        Number.isInteger(t.midi) &&
        t.midi >= 24 &&
        t.midi <= 96 &&
        finite(t.start) &&
        t.start >= 0 &&
        finite(t.duration) &&
        t.duration > 0 &&
        t.start + t.duration <= 40,
    );
  const take = (v: TakeEvidence) =>
    !!v &&
    validMetrics(v.metrics) &&
    Array.isArray(v.notes) &&
    v.notes.length === e.targets.length &&
    v.notes.every(
      (n) =>
        !!n &&
        validMetrics(n.metrics) &&
        (n.signedCents === null || finite(n.signedCents)) &&
        (n.absoluteCents === null ||
          (finite(n.absoluteCents) && n.absoluteCents >= 0)) &&
        (n.onsetDelaySeconds === null ||
          (finite(n.onsetDelaySeconds) &&
            n.onsetDelaySeconds >= 0 &&
            n.onsetDelaySeconds <= 40)),
    );
  return (
    !!e &&
    e.version === 1 &&
    !!e.scoring &&
    Number.isInteger(e.scoring.version) &&
    e.scoring.version > 0 &&
    Number.isInteger(e.scoring.detectorVersion) &&
    e.scoring.detectorVersion > 0 &&
    finite(e.scoring.settle) &&
    e.scoring.settle >= 0 &&
    e.scoring.settle <= 10 &&
    Array.isArray(e.scoring.weights) &&
    e.scoring.weights.length === 3 &&
    e.scoring.weights.every((n) => finite(n) && n >= 0 && n <= 1) &&
    Math.abs(e.scoring.weights.reduce((a, b) => a + b, 0) - 1) < 1e-8 &&
    notes(e.targets) &&
    e.targets.length > 0 &&
    e.targets.every(
      (t, i) =>
        !i ||
        t.start >= e.targets[i - 1].start + e.targets[i - 1].duration - 1e-8,
    ) &&
    typeof e.presentation === "string" &&
    e.presentation.length < 100 &&
    typeof e.accompanied === "boolean" &&
    (e.sound === undefined || e.sound === "piano" || e.sound === "sine") &&
    finite(e.monitorLevel) &&
    e.monitorLevel >= 0 &&
    e.monitorLevel <= 1 &&
    ["session", "user-controlled"].includes(e.reference) &&
    take(e.take) &&
    (e.firstTake === undefined || take(e.firstTake)) &&
    (e.firstAudio === undefined ||
      (!!e.firstTake &&
        !!e.firstAudio &&
        finite(e.firstAudio.monitorLevel) &&
        e.firstAudio.monitorLevel >= 0 &&
        e.firstAudio.monitorLevel <= 1 &&
        (e.firstAudio.sync === undefined || isAudioSync(e.firstAudio.sync)))) &&
    (e.schedule === undefined ||
      (!!e.schedule &&
        notes(e.schedule.reference) &&
        e.schedule.reference.length > 0 &&
        notes(e.schedule.between) &&
        notes(e.schedule.backing) &&
        typeof e.schedule.sustainBacking === "boolean" &&
        finite(e.schedule.prepare) &&
        e.schedule.prepare >= 0 &&
        e.schedule.prepare <= 10 &&
        finite(e.schedule.responseSeconds) &&
        e.schedule.responseSeconds >= durationOf(e.targets) &&
        e.schedule.responseSeconds <= 40)) &&
    (e.challenge === undefined ||
      (!!e.challenge &&
        notes(e.challenge.reference) &&
        notes(e.challenge.backing) &&
        notes(e.challenge.between) &&
        notes(e.challenge.phrase) &&
        finite(e.challenge.prepare) &&
        finite(e.challenge.responseSeconds) &&
        e.challenge.responseSeconds >= durationOf(e.targets)))
  );
}
