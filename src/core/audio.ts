import { durationOf } from "./exercises";
import type { Target } from "./exercises";
import { BUFFER_SIZE, VoiceDetector } from "./pitch";
import type { PitchFrame } from "./scoring";
import { Piano } from "./piano";
import type { PianoVoice } from "./piano";
export class AudioEngine {
  private context?: AudioContext;
  private stream?: MediaStream;
  private source?: MediaStreamAudioSourceNode;
  private analyser?: AnalyserNode;
  private timer?: ReturnType<typeof setInterval>;
  private voices: PianoVoice[] = [];
  private piano = new Piano();
  private generation = 0;
  private detector = new VoiceDetector();
  private async unlock() {
    if (!this.context || this.context.state === "closed")
      this.context = new AudioContext();
    if (this.context.state !== "running") await this.context.resume();
    return this.context;
  }
  stop() {
    this.generation++;
    clearInterval(this.timer);
    this.voices.forEach((voice) => voice.stop());
    this.voices = [];
    this.source?.disconnect();
    this.analyser?.disconnect();
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = undefined;
    this.source = undefined;
    this.analyser = undefined;
  }
  close() {
    this.stop();
    void this.context?.close();
  }
  async reference(
    targets: Target[],
    tick: (time: number) => void,
    done: () => void,
    fail: (message: string) => void,
  ) {
    this.stop();
    const generation = this.generation;
    const ctx = await this.unlock();
    if (generation !== this.generation) return;
    try {
      await this.piano.prepare(ctx, targets);
    } catch (error) {
      if (generation !== this.generation) return;
      throw error;
    }
    if (generation !== this.generation) return;
    const start = ctx.currentTime + 0.08,
      duration = durationOf(targets);
    const voices = await this.piano.play(ctx, targets, start);
    if (generation !== this.generation) {
      voices.forEach((voice) => voice.stop());
      return;
    }
    this.voices = voices;
    this.timer = setInterval(() => {
      if (ctx.state !== "running") {
        this.stop();
        fail("Lyden blev afbrudt. Prøv igen, mens appen er åben.");
        return;
      }
      const time = Math.max(0, ctx.currentTime - start);
      tick(Math.min(time, duration));
      if (time >= duration) {
        this.stop();
        done();
      }
    }, 25);
  }
  async sing(
    targets: Target[],
    countdown: (n: number) => void,
    frame: (f: PitchFrame) => void,
    done: (frames: PitchFrame[]) => void,
    fail: (message: string) => void,
  ) {
    this.stop();
    const generation = this.generation;
    if (!navigator.mediaDevices?.getUserMedia)
      throw new Error(
        "Mikrofonen kræver HTTPS og en browser med mikrofonadgang. Åbn appen i Safari eller Chrome.",
      );
    const ctx = await this.unlock();
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: false,
        noiseSuppression: false,
        autoGainControl: false,
      },
      video: false,
    });
    if (generation !== this.generation) {
      stream.getTracks().forEach((t) => t.stop());
      return;
    }
    this.stream = stream;
    this.source = ctx.createMediaStreamSource(stream);
    this.analyser = ctx.createAnalyser();
    this.analyser.fftSize = BUFFER_SIZE;
    this.analyser.smoothingTimeConstant = 0;
    this.source.connect(this.analyser);
    const samples = new Float32Array(BUFFER_SIZE),
      frames: PitchFrame[] = [];
    const start = performance.now() + 3000,
      duration = durationOf(targets);
    let lastBin = -1;
    countdown(3);
    this.timer = setInterval(() => {
      if (
        ctx.state !== "running" ||
        stream.getAudioTracks().some((t) => t.readyState === "ended" || t.muted)
      ) {
        this.stop();
        fail("Mikrofonen blev afbrudt. Forsøget blev ikke gemt. Prøv igen.");
        return;
      }
      const time = (performance.now() - start) / 1000;
      if (time < 0) {
        countdown(Math.ceil(-time));
        return;
      }
      if (time >= duration) {
        this.stop();
        done(frames);
        return;
      }
      const bin = Math.floor(time / 0.05);
      if (bin === lastBin) return;
      lastBin = bin;
      countdown(0);
      this.analyser!.getFloatTimeDomainData(samples);
      const f = { time, hz: this.detector.detect(samples, ctx.sampleRate) };
      frames.push(f);
      frame(f);
    }, 15);
  }
}
export function audioError(error: unknown) {
  if (error instanceof DOMException) {
    if (error.name === "NotAllowedError")
      return "Mikrofonadgang er blokeret. Tillad mikrofonen i browserens webstedsindstillinger, og prøv igen.";
    if (error.name === "NotFoundError")
      return "Ingen mikrofon fundet. Tilslut en mikrofon, og prøv igen.";
    if (error.name === "NotReadableError")
      return "Mikrofonen er optaget af en anden app. Luk den, og prøv igen.";
  }
  return error instanceof Error
    ? error.message
    : "Lyden kunne ikke startes. Prøv igen.";
}
