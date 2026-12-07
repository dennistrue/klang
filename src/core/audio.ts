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
  private monitor?: GainNode;
  private limiter?: DynamicsCompressorNode;
  private deviceChanged?: () => void;
  private toneGeneration = 0;
  private async unlock() {
    if (!this.context || this.context.state === "closed")
      this.context = new AudioContext({ latencyHint: "interactive" });
    if (this.context.state !== "running") await this.context.resume();
    return this.context;
  }
  stop() {
    this.generation++;
    clearInterval(this.timer);
    this.toneGeneration++;
    this.monitor?.disconnect();
    this.limiter?.disconnect();
    this.monitor = undefined;
    this.limiter = undefined;
    if (this.deviceChanged)
      navigator.mediaDevices?.removeEventListener(
        "devicechange",
        this.deviceChanged,
      );
    this.deviceChanged = undefined;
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
  setMonitoring(level: number) {
    const ctx = this.context;
    if (!ctx || !this.source || !this.capturing) return;
    level = Math.max(0, Math.min(0.6, Number.isFinite(level) ? level : 0));
    if (level === 0) {
      if (this.monitor) {
        this.monitor.gain.value = 0;
        this.source.disconnect(this.monitor);
        this.monitor.disconnect();
      }
      this.limiter?.disconnect();
      this.monitor = undefined;
      this.limiter = undefined;
      return;
    }
    if (!this.monitor) {
      this.monitor = ctx.createGain();
      this.monitor.gain.value = 0;
      this.monitor.channelCount = 1;
      this.monitor.channelCountMode = "explicit";
      this.limiter = ctx.createDynamicsCompressor();
      this.limiter.threshold.value = -6;
      this.limiter.knee.value = 0;
      this.limiter.ratio.value = 20;
      this.limiter.attack.value = 0.003;
      this.limiter.release.value = 0.15;
      this.source.connect(this.monitor);
      this.monitor.connect(this.limiter);
      this.limiter.connect(ctx.destination);
    }
    this.monitor.gain.setTargetAtTime(level, ctx.currentTime, 0.015);
  }
  private async openInput(generation: number, fail: (message: string) => void) {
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
    if (generation !== this.generation) return null;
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
      return null;
    }
    this.stream = stream;
    if (ctx.state !== "running") await ctx.resume();
    if (generation !== this.generation) return null;
    this.source = ctx.createMediaStreamSource(stream);

    this.deviceChanged = () => {
      if (generation !== this.generation) return;
      this.stop();
      fail("Lydudstyret blev ændret. Tjek hovedtelefonerne, og start igen.");
    };
    navigator.mediaDevices.addEventListener("devicechange", this.deviceChanged);
    return ctx;
  }
  private connectCapture(
    ctx: AudioContext,
    startFrame: number,
    duration: number,
    packet: (data: CapturePacket) => void,
    fail: (message: string) => void,
  ) {
    const generation = this.generation;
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
      if (generation === this.generation) {
        this.stop();
        fail("Lydmålingen blev afbrudt. Prøv igen.");
      }
    };
    capture.port.onmessage = ({ data }: MessageEvent<CapturePacket>) => {
      if (generation === this.generation) packet(data);
    };
    this.source!.connect(capture);
    capture.connect(ctx.destination); // Silent capture output.
  }
  async follow(
    midi: number,
    frame: (frame: PitchFrame) => void,
    ready: () => void,
    fail: (message: string) => void,
    monitorLevel = 0,
  ) {
    this.stop();
    const generation = this.generation;
    try {
      const ctx = await this.openInput(generation, fail);
      if (!ctx) return;
      await this.changeFollowTone(midi);
      if (generation !== this.generation) return;
      this.setMonitoring(monitorLevel);
      const startFrame = Math.ceil((ctx.currentTime + 0.1) * ctx.sampleRate),
        stream = this.stream!;
      this.connectCapture(
        ctx,
        startFrame,
        Infinity,
        (data) =>
          frame({
            time: data.time,
            hz: this.detector.detect(data.samples, ctx.sampleRate),
          }),
        fail,
      );
      this.timer = setInterval(() => {
        if (
          ctx.state !== "running" ||
          stream
            .getAudioTracks()
            .some((t) => t.readyState === "ended" || t.muted)
        ) {
          this.stop();
          fail("Mikrofonen blev afbrudt. Start igen, mens appen er åben.");
        }
      }, 25);
      ready();
    } catch (error) {
      if (generation !== this.generation) return;
      this.stop();
      throw error;
    }
  }
  async changeFollowTone(midi: number) {
    const ctx = this.context,
      generation = this.generation,
      tone = ++this.toneGeneration;
    if (!ctx || !this.capturing) return;
    await this.piano.prepare(ctx, [{ midi, start: 0, duration: 1 }]);
    if (generation !== this.generation || tone !== this.toneGeneration) return;
    const voice = await this.piano.sustain(ctx, midi);
    if (generation !== this.generation || tone !== this.toneGeneration) {
      voice.stop();
      return;
    }
    this.voices.forEach((voice) => voice.stop());
    this.voices = [voice];
  }
  async sing(
    targets: Target[],
    countdown: (n: number) => void,
    frame: (f: PitchFrame) => void,
    done: (frames: PitchFrame[], recording: Blob) => void,
    fail: (message: string) => void,
    position?: (time: number) => void,
    monitorLevel = 0,
  ) {
    this.stop();
    const generation = this.generation;
    try {
      const ctx = await this.openInput(generation, fail);
      if (!ctx) return;
      this.setMonitoring(monitorLevel);
      const stream = this.stream!;
      const startFrame = Math.ceil((ctx.currentTime + 3) * ctx.sampleRate),
        start = startFrame / ctx.sampleRate,
        duration = durationOf(targets),
        frames: PitchFrame[] = [],
        chunks: Float32Array[] = [];
      this.connectCapture(
        ctx,
        startFrame,
        duration,
        (data) => {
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
        },
        fail,
      );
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
