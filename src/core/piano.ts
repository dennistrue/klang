import samples from "./piano-samples.json" with { type: "json" };
import type { Target } from "./exercises";
import { loadVolume, peakGain } from "./audioSettings";
export type PianoVoice = { stop: () => void };
/** Use a nearby recorded piano key, at most one semitone away.
 * Small measured tuning corrections keep the reference near equal temperament.
 */
export function pianoSample(midi: number) {
  const sample = samples.reduce((best, candidate) =>
    Math.abs(candidate.midi - midi) < Math.abs(best.midi - midi)
      ? candidate
      : best,
  );
  return {
    ...sample,
    playbackRate: 2 ** ((midi - sample.midi - sample.tuningCents / 100) / 12),
  };
}
export class Piano {
  private buffers = new Map<number, Promise<AudioBuffer>>();
  async prepare(context: AudioContext, targets: Target[]) {
    await Promise.all(
      targets.map((target) => {
        const sample = pianoSample(target.midi);
        if (!this.buffers.has(sample.midi)) {
          const pending = fetch(
            `${import.meta.env.BASE_URL}audio/piano/${sample.file}`,
          )
            .then((response) => {
              if (!response.ok) throw new Error("Sample unavailable");
              return response.arrayBuffer();
            })
            .then((data) => context.decodeAudioData(data))
            .catch(() => {
              this.buffers.delete(sample.midi);
              throw new Error(
                "Klavertonerne kunne ikke indlæses. Åbn appen med internet én gang, og prøv igen.",
              );
            });
          this.buffers.set(sample.midi, pending);
        }
        return this.buffers.get(sample.midi)!;
      }),
    );
  }
  async play(
    context: AudioContext,
    targets: Target[],
    start: number,
  ): Promise<PianoVoice[]> {
    // prepare() has already resolved these buffers before the playback clock starts.
    const buffers = await Promise.all(
      targets.map((t) => this.buffers.get(pianoSample(t.midi).midi)!),
    );
    return targets.map((target, i) => {
      const source = context.createBufferSource(),
        gain = context.createGain();
      const from = start + target.start,
        until = from + target.duration;
      source.buffer = buffers[i];
      source.playbackRate.value = pianoSample(target.midi).playbackRate;
      const level = peakGain(buffers[i], loadVolume());
      gain.gain.setValueAtTime(0, from);
      gain.gain.linearRampToValueAtTime(level, from + 0.003);
      gain.gain.setValueAtTime(level, until - 0.12);
      gain.gain.linearRampToValueAtTime(0, until);
      source.connect(gain);
      gain.connect(context.destination);
      source.start(from);
      source.stop(until);
      source.onended = () => {
        source.disconnect();
        gain.disconnect();
      };
      return {
        stop: () => {
          try {
            source.stop();
          } catch {
            /* Already ended. */
          }
          source.disconnect();
          gain.disconnect();
        },
      };
    });
  }
}
