import { DEFAULT_RANGE } from "./exercises";
import type { VoiceRange } from "./exercises";
import type { Attempt } from "./storage";
export const VOICE_RANGE_KEY = "klang.range.v1";
const DAY = 86400000;
export type RangeChange = {
  at: string;
  kind: "test" | "low" | "high";
  comfortable: VoiceRange;
  training: VoiceRange;
};
export type VoiceProfile = {
  version: 1;
  active: boolean;
  comfortable: VoiceRange;
  testedAt: string;
  adjustedAt: string;
  nextSide: "low" | "high";
  snoozeUntil?: string;
  changes: RangeChange[];
};
export type VoiceSettings = VoiceRange & { profile?: VoiceProfile };
export const validRange = (r: VoiceRange, integer = true) =>
  !!r &&
  Number.isFinite(r.low) &&
  Number.isFinite(r.high) &&
  (!integer || (Number.isInteger(r.low) && Number.isInteger(r.high))) &&
  r.low >= 36 &&
  r.high <= 84 &&
  r.high >= r.low;
const dateOK = (v: unknown): v is string =>
  typeof v === "string" && Number.isFinite(Date.parse(v));
export function trainingRange(comfortable: VoiceRange): VoiceRange {
  if (!validRange(comfortable, false))
    throw new Error("Please measure a comfortable low and high note.");
  // One semitone inside each edge when possible; never widen a narrow measurement.
  const margin = comfortable.high - comfortable.low >= 3 ? 1 : 0;
  const range = {
    low: Math.ceil(comfortable.low + margin),
    high: Math.floor(comfortable.high - margin),
  };
  if (range.high < range.low)
    throw new Error(
      "We have not found a whole training note inside these limits yet. Try another comfortable measurement; your existing range is kept.",
    );
  return range;
}
function validProfile(p: VoiceProfile): boolean {
  return (
    !!p &&
    p.version === 1 &&
    typeof p.active === "boolean" &&
    validRange(p.comfortable, false) &&
    dateOK(p.testedAt) &&
    dateOK(p.adjustedAt) &&
    ["low", "high"].includes(p.nextSide) &&
    (p.snoozeUntil === undefined || dateOK(p.snoozeUntil)) &&
    Array.isArray(p.changes) &&
    p.changes.every(
      (c) =>
        !!c &&
        dateOK(c.at) &&
        ["test", "low", "high"].includes(c.kind) &&
        validRange(c.comfortable, false) &&
        validRange(c.training),
    )
  );
}
export function loadVoiceSettings(): VoiceSettings {
  try {
    const r = JSON.parse(localStorage.getItem(VOICE_RANGE_KEY) || "null");
    if (!validRange(r)) return { ...DEFAULT_RANGE };
    if (
      r.profile &&
      (!validProfile(r.profile) ||
        (r.profile.active &&
          (r.low < r.profile.comfortable.low ||
            r.high > r.profile.comfortable.high)))
    )
      return { low: r.low, high: r.high };
    return {
      low: r.low,
      high: r.high,
      ...(r.profile ? { profile: r.profile } : {}),
    };
  } catch {
    return { ...DEFAULT_RANGE };
  }
}
export function saveManualRange(range: VoiceRange) {
  if (!validRange(range)) throw new Error("Choose a valid training range.");
  const old = loadVoiceSettings();
  localStorage.setItem(
    VOICE_RANGE_KEY,
    JSON.stringify({
      ...range,
      ...(old.profile ? { profile: { ...old.profile, active: false } } : {}),
    }),
  );
}
export function saveComfortRange(
  comfortable: VoiceRange,
  kind: RangeChange["kind"] = "test",
  now = new Date(),
): VoiceSettings {
  const old = loadVoiceSettings();
  if (kind !== "test" && !old.profile?.active)
    throw new Error("Start with a full range test first.");
  if (kind !== "test") {
    const before = old.profile!.comfortable;
    const distance =
      kind === "low"
        ? before.low - comfortable.low
        : comfortable.high - before.high;
    const sameOther =
      kind === "low"
        ? comfortable.high === before.high
        : comfortable.low === before.low;
    if (!sameOther || distance < 0.15 || distance > 3)
      throw new Error("Keep this check to one small, confirmed extension.");
  }
  const training = trainingRange(comfortable);
  const at = now.toISOString();
  const entry: RangeChange = {
    at,
    kind,
    comfortable: { ...comfortable },
    training,
  };
  const profile: VoiceProfile = {
    version: 1,
    active: true,
    comfortable: { ...comfortable },
    testedAt: kind === "test" ? at : old.profile!.testedAt,
    adjustedAt: at,
    nextSide: kind === "low" ? "high" : "low",
    changes: [...(old.profile?.changes || []), entry],
  };
  const next = { ...training, profile };
  // One atomic localStorage write for both ranges and their change log.
  localStorage.setItem(VOICE_RANGE_KEY, JSON.stringify(next));
  return next;
}
export function rangeSuggestion(
  settings: VoiceSettings,
  history: Attempt[],
  now = new Date(),
): "test" | "low" | "high" | null {
  const p = settings.profile;
  if (!p || (p.snoozeUntil && Date.parse(p.snoozeUntil) > now.getTime()))
    return null;
  if (now.getTime() - Date.parse(p.testedAt) >= 30 * DAY) return "test";
  if (!p.active || now.getTime() - Date.parse(p.adjustedAt) < 7 * DAY)
    return null;
  const days = new Set(
    history
      .filter(
        (a) =>
          Date.parse(a.date) > Date.parse(p.adjustedAt) &&
          Date.parse(a.date) <= now.getTime(),
      )
      .map((a) => new Date(a.date).toLocaleDateString("en-CA")),
  );
  if (days.size < 3) return null;
  const canTry = (side: "low" | "high") =>
    side === "low" ? p.comfortable.low > 36 : p.comfortable.high < 84;
  if (canTry(p.nextSide)) return p.nextSide;
  const other = p.nextSide === "low" ? "high" : "low";
  return canTry(other) ? other : null;
}
export function snoozeRangeSuggestion(now = new Date()) {
  const current = loadVoiceSettings();
  if (!current.profile) return;
  localStorage.setItem(
    VOICE_RANGE_KEY,
    JSON.stringify({
      ...current,
      profile: {
        ...current.profile,
        snoozeUntil: new Date(now.getTime() + 7 * DAY).toISOString(),
      },
    }),
  );
}
