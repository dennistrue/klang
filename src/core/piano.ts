import samples from "./piano-samples.json" with { type: "json" };
import type { Target } from "./exercises";
import { loadVolume, peakGain } from "./audioSettings";
import { sustainLoop } from "./sustain";
import { midiToHz } from "./exercises";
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
  private held = new Map<number, AudioBuffer>();
  async prepareSustain(context: AudioContext, targets: Target[]) {
    await this.prepare(context, targets);
    for (const midi of new Set(targets.map((t) => pianoSample(t.midi).midi))) {
      if (this.held.has(midi)) continue;
      const buffer = await this.buffers.get(midi)!;
      const sample = pianoSample(midi);
      const channels = Array.from({ length: buffer.numberOfChannels }, (_, i) =>
        buffer.getChannelData(i),
      );
      const loop = sustainLoop(
        channels,
        buffer.sampleRate,
        midiToHz(midi + sample.tuningCents / 100),
      );
      const held = context.createBuffer(
        loop.length,
        loop[0].length,
        buffer.sampleRate,
      );
      loop.forEach((channel, i) => held.getChannelData(i).set(channel));
      this.held.set(midi, held);
    }
  }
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
                "Piano sounds could not be loaded. Open the app online once and try again.",
              );
            });
          this.buffers.set(sample.midi, pending);
        }
        return this.buffers.get(sample.midi)!;
      }),
    );
  }
  async sustain(
    context: AudioContext,
    midi: number,
    destination: AudioNode = context.destination,
    when?: number,
    duration?: number,
  ): Promise<PianoVoice> {
    await this.prepareSustain(context, [{ midi, start: 0, duration: 1 }]);
    const sample = pianoSample(midi),
      held = this.held.get(sample.midi)!;
    const source = context.createBufferSource(),
      gain = context.createGain();
    source.buffer = held;
    source.loop = true;
    source.playbackRate.value = sample.playbackRate;
    // Lower than a struck reference: this tone keeps sounding while the user sings.
    const start = when ?? context.currentTime;
    const level = peakGain(held, loadVolume() * 0.45);
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(level, start + 0.08);
    if (duration !== undefined) {
      gain.gain.setValueAtTime(level, start + duration - 0.08);
      gain.gain.linearRampToValueAtTime(0, start + duration);
    }
    source.connect(gain);
    gain.connect(destination);
    source.start(start);
    if (duration !== undefined) source.stop(start + duration);
    source.onended = () => {
      source.disconnect();
      gain.disconnect();
    };
    return {
      stop: () => {
        try {
          source.stop();
        } catch {}
        source.disconnect();
        gain.disconnect();
      },
    };
  }
  async playAlong(
    context: AudioContext,
    targets: Target[],
    start: number,
    destination: AudioNode = context.destination,
  ) {
    return Promise.all(
      targets.map((target) =>
        this.sustain(
          context,
          target.midi,
          destination,
          start + target.start,
          target.duration,
        ),
      ),
    );
  }
  async play(
    context: AudioContext,
    targets: Target[],
    start: number,
    destination: AudioNode = context.destination,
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
      // Chord references share the same peak budget as a single note.
      // Otherwise two full-volume samples can clip when their peaks align.
      const voices = targets.filter(
        (t) =>
          t.start < target.start + target.duration - 1e-8 &&
          t.start + t.duration > target.start + 1e-8,
      ).length;
      const level = peakGain(buffers[i], loadVolume() / Math.max(1, voices));
      gain.gain.setValueAtTime(0, from);
      gain.gain.linearRampToValueAtTime(level, from + 0.003);
      gain.gain.setValueAtTime(level, until - 0.12);
      gain.gain.linearRampToValueAtTime(0, until);
      source.connect(gain);
      gain.connect(destination);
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
