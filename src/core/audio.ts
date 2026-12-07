import { durationOf } from "./exercises";
import type { Target } from "./exercises";
import { VoiceDetector } from "./pitch";
import type { PitchFrame } from "./scoring";
import { Piano } from "./piano";
import type { PianoVoice } from "./piano";
import captureUrl from "./capture.worklet.ts?worker&url";
import type { CapturePacket } from "./capture";
import { encodeWav } from "./recording";
import { loadVolume, peakGain, setAudioMode } from "./audioSettings";
export class AudioEngine {
  private context?: AudioContext;
  private stream?: MediaStream;
  private source?: MediaStreamAudioSourceNode;
  private capture?: AudioWorkletNode;
  private capturing = false;
  private loadedContext?: AudioContext;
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
    this.capture?.disconnect();
    if (this.capture) {
      this.capture.port.onmessage = null;
      this.capture.port.close();
    }
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = undefined;
    this.source = undefined;
    this.capture = undefined;
    if (this.capturing) {
      this.capturing = false;
      // A fresh playback context prevents retaining iOS's microphone route/gain.
      void this.context?.close().catch(() => {});
      this.context = undefined;
    }
    setAudioMode("playback");
  }
  close() {
    this.stop();
    void this.context?.close().catch(() => {});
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
    const start = ctx.currentTime + 1.2,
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
      const time = ctx.currentTime - start;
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
    done: (frames: PitchFrame[], recording: Blob) => void,
    fail: (message: string) => void,
    position?: (time: number) => void,
  ) {
    this.stop();
    const generation = this.generation;
    try {
      if (!navigator.mediaDevices?.getUserMedia)
        throw new Error(
          "Mikrofonen kræver HTTPS og en browser med mikrofonadgang. Åbn appen i Safari eller Chrome.",
        );
      void this.context?.close().catch(() => {});
      this.context = undefined;
      setAudioMode("play-and-record");
      this.capturing = true;
      const ctx = await this.unlock();
      if (!ctx.audioWorklet)
        throw new Error(
          "Din browser understøtter ikke stabil lydmåling. Opdatér Safari eller Chrome, og prøv igen.",
        );
      if (this.loadedContext !== ctx) {
        await ctx.audioWorklet.addModule(captureUrl);
        this.loadedContext = ctx;
      }
      if (generation !== this.generation) return;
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
      if (ctx.state !== "running") await ctx.resume();
      if (generation !== this.generation) return;
      this.source = ctx.createMediaStreamSource(stream);
      const startFrame = Math.ceil((ctx.currentTime + 3) * ctx.sampleRate),
        start = startFrame / ctx.sampleRate,
        duration = durationOf(targets),
        frames: PitchFrame[] = [],
        chunks: Float32Array[] = [];
      const capture = new AudioWorkletNode(ctx, "klang-capture", {
        numberOfInputs: 1,
        numberOfOutputs: 1,
        channelCount: 1,
        channelCountMode: "explicit",
        channelInterpretation: "speakers",
        outputChannelCount: [1],
        processorOptions: { startFrame, duration },
      });
      this.capture = capture;
      capture.onprocessorerror = () => {
        if (generation !== this.generation) return;
        this.stop();
        fail("Lydmålingen blev afbrudt. Prøv forsøget igen.");
      };
      capture.port.onmessage = ({ data }: MessageEvent<CapturePacket>) => {
        if (generation !== this.generation) return;
        const f = {
          time: data.time,
          hz: this.detector.detect(data.samples, ctx.sampleRate),
        };
        frames.push(f);
        chunks.push(data.pcm);
        countdown(0);
        frame(f);
        if (data.done) {
          const recording = encodeWav(chunks, ctx.sampleRate);
          this.stop();
          done(frames, recording);
        }
      };
      this.source.connect(capture);
      capture.connect(ctx.destination); // Worklet output is always silence.
      countdown(3);
      let lastCount = 3;
      this.timer = setInterval(() => {
        if (
          ctx.state !== "running" ||
          stream
            .getAudioTracks()
            .some((t) => t.readyState === "ended" || t.muted)
        ) {
          this.stop();
          fail("Mikrofonen blev afbrudt. Forsøget blev ikke gemt. Prøv igen.");
          return;
        }
        position?.(Math.min(duration, ctx.currentTime - start));
        const remaining = Math.max(0, Math.ceil(start - ctx.currentTime));
        if (remaining !== lastCount) {
          lastCount = remaining;
          countdown(remaining);
        }
      }, 25);
    } catch (error) {
      if (generation !== this.generation) return;
      this.stop();
      throw error;
    }
  }
  async replay(
    recording: Blob,
    tick: (time: number) => void,
    done: () => void,
    fail: (message: string) => void,
  ) {
    this.stop();
    const generation = this.generation;
    const ctx = await this.unlock();
    const buffer = await ctx.decodeAudioData(await recording.arrayBuffer());
    if (generation !== this.generation) return;
    const source = ctx.createBufferSource(),
      gain = ctx.createGain();
    source.buffer = buffer;
    gain.gain.value = peakGain(buffer, loadVolume());
    source.connect(gain);
    gain.connect(ctx.destination);
    const start = ctx.currentTime;
    this.voices = [
      {
        stop: () => {
          try {
            source.stop();
          } catch {}
          source.disconnect();
          gain.disconnect();
        },
      },
    ];
    source.onended = () => {
      if (generation === this.generation) {
        this.stop();
        tick(buffer.duration);
        done();
      }
    };
    source.start();
    this.timer = setInterval(() => {
      if (ctx.state !== "running") {
        this.stop();
        fail("Afspilningen blev afbrudt. Prøv igen.");
        return;
      }
      tick(Math.min(buffer.duration, ctx.currentTime - start));
    }, 25);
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
