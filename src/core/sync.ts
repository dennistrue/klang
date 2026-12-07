export type AudioSync = {
  id: string;
  enabled: boolean;
  playbackMs: number;
  captureOutputMs: number;
  inputMs: number;
  inputMeasured: boolean;
  savedAt: string;
};
export const NO_SYNC: AudioSync = {
  id: "",
  enabled: false,
  playbackMs: 0,
  captureOutputMs: 0,
  inputMs: 0,
  inputMeasured: false,
  savedAt: "",
};
const KEY = "klang.sync.v1";
export const SYNC_CHANGED = "klang-sync-change";
let invalidated = false;
export function isAudioSync(value: unknown): value is AudioSync {
  if (!value || typeof value !== "object") return false;
  const v = value as AudioSync;
  return (
    typeof v.id === "string" &&
    /^[\w-]{1,80}$/.test(v.id) &&
    typeof v.enabled === "boolean" &&
    typeof v.inputMeasured === "boolean" &&
    typeof v.savedAt === "string" &&
    Number.isFinite(Date.parse(v.savedAt)) &&
    [v.playbackMs, v.captureOutputMs, v.inputMs].every(
      (n) => Number.isInteger(n) && n >= 0 && n <= 1000,
    )
  );
}
export function loadSync(): AudioSync {
  try {
    const value = JSON.parse(localStorage.getItem(KEY) || "null");
    return isAudioSync(value)
      ? { ...value, enabled: value.enabled && !invalidated }
      : { ...NO_SYNC };
  } catch {
    return { ...NO_SYNC };
  }
}
export function saveSync(value: AudioSync) {
  localStorage.setItem(KEY, JSON.stringify(value));
  invalidated = false;
  window.dispatchEvent(new Event(SYNC_CHANGED));
}
export function effectiveSync(value = loadSync()): AudioSync {
  return value.enabled ? value : { ...NO_SYNC };
}
export function invalidateSync() {
  const value = loadSync();
  if (value.enabled) {
    invalidated = true;
    try {
      saveSync({ ...value, enabled: false });
    } catch {
      window.dispatchEvent(new Event(SYNC_CHANGED));
    }
  }
}
/** Reference starts on the output clock; capture starts when that sung sound
 * reaches the input clock. Frames/WAV therefore keep their original timestamps.
 */
export function singingTiming(
  now: number,
  rate: number,
  sync: AudioSync,
  accompanied: boolean,
) {
  const active = effectiveSync(sync);
  const outputStart = now + 3;
  const heardStart =
    outputStart + (accompanied ? active.captureOutputMs / 1000 : 0);
  const captureFrame = Math.ceil((heardStart + active.inputMs / 1000) * rate);
  return { outputStart, heardStart, captureFrame };
}
export const syncSuffix = (sync: AudioSync) =>
  sync.enabled ? `:sync-${sync.id}` : "";
