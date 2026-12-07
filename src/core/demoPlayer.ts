import { Piano } from "./piano";
import type { PianoVoice } from "./piano";
import type { Target } from "./exercises";
import { setAudioMode } from "./audioSettings";
import { effectiveSync } from "./sync";

type Playback = {
  seconds: number;
  tone?: number;
  reference?: Target[];
  voice?: Float32Array;
  lead?: number;
};
/** Playback-only: deliberately has no microphone or persistence capability. */
export class DemoPlayer {
  private context?: AudioContext;
  private gain?: GainNode;
  private piano = new Piano();
  private voices: PianoVoice[] = [];
  private generation = 0;
  private raf = 0;
  private tick?: () => void;
  private muted = false;
  private paused = false;
  setMuted(muted: boolean) {
    this.muted = muted;
    if (this.context && this.gain)
      this.gain.gain.setTargetAtTime(
        muted ? 0 : 0.8,
        this.context.currentTime,
        0.015,
      );
  }
  stop() {
    this.generation++;
    cancelAnimationFrame(this.raf);
    this.tick = undefined;
    this.voices.forEach((v) => v.stop());
    this.voices = [];
  }
  close() {
    this.stop();
    void this.context?.close().catch(() => {});
  }
  pause() {
    this.paused = true;
    cancelAnimationFrame(this.raf);
    void this.context?.suspend().catch(() => {});
  }
  async resume() {
    const generation = this.generation;
    await this.context?.resume();
    if (generation !== this.generation) return;
    this.paused = false;
    if (this.tick) this.raf = requestAnimationFrame(this.tick);
  }
  async play(spec: Playback, onTime: (t: number) => void, done: () => void) {
    this.stop();
    const generation = this.generation;
    this.paused = false;
    setAudioMode("playback");
    if (!this.context) {
      this.context = new AudioContext();
      this.gain = this.context.createGain();
      this.gain.gain.value = this.muted ? 0 : 0.8;
      this.gain.connect(this.context.destination);
    }
    const ctx = this.context;
    await ctx.resume();
    if (generation !== this.generation) return;
    if (spec.reference || spec.tone !== undefined)
      await this.piano.prepare(
        ctx,
        spec.reference || [{ midi: spec.tone!, start: 0, duration: 1 }],
      );
    if (generation !== this.generation) return;
    const start = ctx.currentTime;
    const outputDelay = effectiveSync().playbackMs / 1000;
    let voices: PianoVoice[] = [];
    if (spec.reference)
      voices = await (
        spec.voice
          ? this.piano.playAlong.bind(this.piano)
          : this.piano.play.bind(this.piano)
      )(ctx, spec.reference, start + (spec.lead || 0), this.gain!);
    if (spec.tone !== undefined)
      voices = [await this.piano.sustain(ctx, spec.tone, this.gain!)];
    if (generation !== this.generation) {
      voices.forEach((v) => v.stop());
      return;
    }
    this.voices = voices;
    if (spec.voice) {
      const buffer = ctx.createBuffer(1, spec.voice.length, 24000);
      buffer.getChannelData(0).set(spec.voice);
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.connect(this.gain!);
      source.start(start + (spec.lead || 0));
      this.voices.push({
        stop: () => {
          try {
            source.stop();
          } catch {}
          source.disconnect();
        },
      });
    }
    const tick = () => {
      if (generation !== this.generation || this.paused) return;
      const elapsed = Math.max(
        0,
        Math.min(spec.seconds, ctx.currentTime - start - outputDelay),
      );
      onTime(elapsed);
      if (elapsed >= spec.seconds) {
        this.stop();
        done();
      } else this.raf = requestAnimationFrame(tick);
    };
    this.tick = tick;
    if (!this.paused) this.raf = requestAnimationFrame(tick);
  }
}
