type AudioSession = { type: "auto" | "playback" | "play-and-record" };
/** Safari's session otherwise can remain in quiet receiver/communication mode.
 * Playback follows the output selected in iOS (including headphones).
 */
export function setAudioMode(mode: "playback" | "play-and-record") {
  try {
    const session = (navigator as Navigator & { audioSession?: AudioSession })
      .audioSession;
    if (session) session.type = mode;
  } catch {
    /* Optional API; other browsers use their normal media route. */
  }
}
export function loadVolume() {
  try {
    const raw = localStorage.getItem("klang.volume.v1");
    const value = raw === null ? 0.85 : Number(raw);
    return Number.isFinite(value) ? Math.max(0.1, Math.min(1, value)) : 0.85;
  } catch {
    return 0.85;
  }
}
export function saveVolume(value: number) {
  localStorage.setItem("klang.volume.v1", String(value));
}
type SampleBuffer = Pick<AudioBuffer, "numberOfChannels" | "getChannelData">;
const peaks = new WeakMap<SampleBuffer, number>();
export function peakGain(buffer: SampleBuffer, volume: number) {
  const cached = peaks.get(buffer);
  if (cached !== undefined) return cached * volume;
  let peak = 0;
  for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
    for (const sample of buffer.getChannelData(channel))
      peak = Math.max(peak, Math.abs(sample));
  }
  const gain = peak > 0 ? Math.min(12, 0.9 / peak) : 0;
  peaks.set(buffer, gain);
  return gain * volume;
}

export type SupportSound = "piano" | "sine";
const SUPPORT_SOUND_KEY = "pitch-story.support-sound.v1";
export function loadSupportSound(): SupportSound {
  try {
    return localStorage.getItem(SUPPORT_SOUND_KEY) === "sine"
      ? "sine"
      : "piano";
  } catch {
    return "piano";
  }
}
export function saveSupportSound(sound: SupportSound) {
  try {
    localStorage.setItem(SUPPORT_SOUND_KEY, sound);
  } catch {
    // The selection still applies to the current screen.
  }
}
