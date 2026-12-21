import { playSine, sineVoice } from "./sine";
import type { SupportSound } from "./audioSettings";
import { durationOf } from "./exercises";
import type { Target } from "./exercises";
import { VoiceDetector } from "./pitch";
import type { PitchFrame } from "./scoring";
import { Piano } from "./piano";
import type { PianoVoice } from "./piano";
import captureUrl from "./capture.worklet.ts?worker&url";
import type { CapturePacket, CaptureWindow } from "./capture";
import { sessionTimeline, sessionPosition } from "./session";
import type { SessionCue, SessionPosition } from "./session";
import { encodeWav } from "./recording";
import { loadVolume, peakGain, setAudioMode } from "./audioSettings";
import { effectiveSync, singingTiming } from "./sync";
import type { AudioSync } from "./sync";
import {
  calibrationClick,
  CALIBRATION_PULSES,
  CALIBRATION_SECONDS,
  measureDelay,
} from "./calibration";
import type { DelayMeasurement } from "./calibration";
export class AudioEngine {
  private context?: AudioContext;
  private stream?: MediaStream;
  private source?: MediaStreamAudioSourceNode;
  private capture?: AudioWorkletNode;
  private capturing = false;
  private scheduledTrack = false;
  private loadedContext?: AudioContext;
  private timer?: ReturnType<typeof setInterval>;
  private voices: PianoVoice[] = [];
  private piano = new Piano();
  onMicrophoneChange?: (name: string | null) => void;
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
    this.onMicrophoneChange?.(null);
    this.source = undefined;
    this.capture = undefined;
    if (this.capturing || this.scheduledTrack) {
      this.capturing = false;
      this.scheduledTrack = false;
      // This also cancels all future notes in a pre-scheduled preview.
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
    sound: SupportSound = "piano",
  ) {
    this.stop();
    const generation = this.generation;
    const ctx = await this.unlock();
    const outputDelay = effectiveSync().playbackMs / 1000;
    if (generation !== this.generation) return;
    this.watchDevices(generation, fail);
    try {
      if (sound === "piano") await this.piano.prepare(ctx, targets);
    } catch (error) {
      if (generation !== this.generation) return;
      throw error;
    }
    if (generation !== this.generation) return;
    const start = ctx.currentTime + 1.2,
      duration = durationOf(targets);
    const voices =
      sound === "sine"
        ? playSine(ctx, targets, start)
        : await this.piano.play(ctx, targets, start);
    if (generation !== this.generation) {
      voices.forEach((voice) => voice.stop());
      return;
    }
    this.voices = voices;
    this.timer = setInterval(() => {
      if (ctx.state !== "running") {
        this.stop();
        fail("Audio was interrupted. Try again with the app open.");
        return;
      }
      const time = ctx.currentTime - start - outputDelay;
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
        "The microphone requires HTTPS and a browser with microphone access. Open the app in Safari or Chrome.",
      );
    void this.context?.close().catch(() => {});
    this.context = undefined;
    setAudioMode("play-and-record");
    this.capturing = true;
    const ctx = await this.unlock();
    if (!ctx.audioWorklet)
      throw new Error(
        "Your browser does not support stable audio measurement. Update Safari or Chrome and try again.",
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
    this.onMicrophoneChange?.(
      stream.getAudioTracks()[0]?.label || "System default microphone",
    );
    if (ctx.state !== "running") await ctx.resume();
    if (generation !== this.generation) return null;
    this.source = ctx.createMediaStreamSource(stream);

    this.watchDevices(generation, fail);
    return ctx;
  }
  private watchDevices(generation: number, fail: (message: string) => void) {
    this.deviceChanged = () => {
      if (generation !== this.generation) return;
      this.stop();
      fail("Audio equipment changed. Check your headphones and start again.");
    };
    navigator.mediaDevices?.addEventListener(
      "devicechange",
      this.deviceChanged,
    );
  }
  private connectCapture(
    ctx: AudioContext,
    startFrame: number,
    duration: number,
    packet: (data: CapturePacket) => void,
    fail: (message: string) => void,
    windows?: CaptureWindow[],
  ) {
    const generation = this.generation;
    const capture = new AudioWorkletNode(ctx, "klang-capture", {
      numberOfInputs: 1,
      numberOfOutputs: 1,
      channelCount: 1,
      channelCountMode: "explicit",
      channelInterpretation: "speakers",
      outputChannelCount: [1],
      processorOptions: { startFrame, duration, windows },
    });
    this.capture = capture;
    capture.onprocessorerror = () => {
      if (generation === this.generation) {
        this.stop();
        fail("Audio measurement was interrupted. Try again.");
      }
    };
    capture.port.onmessage = ({ data }: MessageEvent<CapturePacket>) => {
      if (generation === this.generation) packet(data);
    };
    this.source!.connect(capture);
    capture.connect(ctx.destination); // Silent capture output.
  }
  private clicks(ctx: AudioContext, times: number[]) {
    const data = calibrationClick(ctx.sampleRate),
      buffer = ctx.createBuffer(1, data.length, ctx.sampleRate);
    buffer.getChannelData(0).set(data);
    for (const time of times) {
      const source = ctx.createBufferSource(),
        gain = ctx.createGain();
      source.buffer = buffer;
      gain.gain.value = loadVolume();
      source.connect(gain);
      gain.connect(ctx.destination);
      source.start(time);
      source.onended = () => {
        source.disconnect();
        gain.disconnect();
      };
      this.voices.push({
        stop: () => {
          try {
            source.stop();
          } catch {}
          source.disconnect();
          gain.disconnect();
        },
      });
    }
  }
  async syncPreview(
    microphone: boolean,
    delay: () => number,
    tick: (phase: number, level: number, microphoneName: string) => void,
    fail: (message: string) => void,
  ) {
    this.stop();
    const generation = this.generation;
    try {
      const ctx = microphone
        ? await this.openInput(generation, fail)
        : await this.unlock();
      if (!ctx || generation !== this.generation) return;
      let level = 0;
      if (!microphone) this.watchDevices(generation, fail);
      if (microphone)
        this.connectCapture(
          ctx,
          Math.ceil(ctx.currentTime * ctx.sampleRate),
          Infinity,
          (packet) => {
            level = Math.sqrt(
              packet.pcm.reduce((sum, n) => sum + n * n, 0) / packet.pcm.length,
            );
          },
          fail,
        );
      const start = ctx.currentTime + 0.6;
      this.clicks(
        ctx,
        Array.from({ length: 60 }, (_, i) => start + i * 1.4),
      );
      this.timer = setInterval(() => {
        if (
          ctx.state !== "running" ||
          this.stream
            ?.getAudioTracks()
            .some((t) => t.readyState === "ended" || t.muted)
        ) {
          this.stop();
          fail("The audio test was interrupted. Start it again.");
          return;
        }
        const time = ctx.currentTime - start - delay() / 1000;
        tick(
          time < 0 ? 1 : (time % 1.4) / 1.4,
          level,
          this.stream?.getAudioTracks()[0]?.label || "",
        );
        if (time > 84) {
          this.stop();
          fail(
            "The audio test has ended. Start it again to make more adjustments.",
          );
        }
      }, 20);
    } catch (e) {
      if (generation !== this.generation) return;
      this.stop();
      throw e;
    }
  }
  async calibrateInput(
    progress: (value: number) => void,
    done: (value: DelayMeasurement) => void,
    fail: (message: string) => void,
  ) {
    this.stop();
    const generation = this.generation;
    try {
      const ctx = await this.openInput(generation, fail);
      if (!ctx) return;
      const startFrame = Math.ceil((ctx.currentTime + 0.4) * ctx.sampleRate),
        start = startFrame / ctx.sampleRate,
        chunks: Float32Array[] = [];
      this.clicks(
        ctx,
        CALIBRATION_PULSES.map((time) => start + time),
      );
      this.connectCapture(
        ctx,
        startFrame,
        CALIBRATION_SECONDS,
        (packet) => {
          chunks.push(packet.pcm);
          progress(Math.min(1, packet.time / CALIBRATION_SECONDS));
          if (packet.done) {
            const pcm = new Float32Array(
              chunks.reduce((sum, c) => sum + c.length, 0),
            );
            let offset = 0;
            for (const chunk of chunks) {
              pcm.set(chunk, offset);
              offset += chunk.length;
            }
            this.stop();
            try {
              done(measureDelay(pcm, ctx.sampleRate));
            } catch (e) {
              fail(audioError(e));
            }
          }
        },
        fail,
      );
      this.timer = setInterval(() => {
        if (
          ctx.state !== "running" ||
          this.stream
            ?.getAudioTracks()
            .some((t) => t.readyState === "ended" || t.muted)
        ) {
          this.stop();
          fail("Measurement was interrupted. Try again with the app open.");
        }
      }, 25);
    } catch (e) {
      if (generation !== this.generation) return;
      this.stop();
      throw e;
    }
  }
  /** Ten-second, silent input check. No recording, pitch score or monitoring. */
  async checkMicrophone(
    level: (rms: number, peak: number) => void,
    ready: () => void,
    done: () => void,
    fail: (message: string) => void,
  ) {
    this.stop();
    const generation = this.generation;
    try {
      const ctx = await this.openInput(generation, fail);
      if (!ctx) return;
      const stream = this.stream!;
      this.connectCapture(
        ctx,
        Math.ceil((ctx.currentTime + 0.1) * ctx.sampleRate),
        10,
        (data) => {
          let energy = 0,
            peak = 0;
          for (const sample of data.pcm) {
            energy += sample * sample;
            peak = Math.max(peak, Math.abs(sample));
          }
          level(Math.sqrt(energy / data.pcm.length), peak);
          if (data.done) {
            this.stop();
            done();
          }
        },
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
          fail("The microphone was disconnected. Restart the test.");
        }
      }, 50);
      ready();
    } catch (error) {
      if (generation !== this.generation) return;
      this.stop();
      throw error;
    }
  }
  async follow(
    midi: number,
    frame: (frame: PitchFrame) => void,
    ready: () => void,
    fail: (message: string) => void,
    monitorLevel = 0,
    sound: SupportSound = "piano",
  ) {
    this.stop();
    const generation = this.generation;
    try {
      const ctx = await this.openInput(generation, fail);
      if (!ctx) return;
      await this.changeFollowTone(midi, sound);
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
          fail(
            "The microphone was disconnected. Start again with the app open.",
          );
        }
      }, 25);
      ready();
    } catch (error) {
      if (generation !== this.generation) return;
      this.stop();
      throw error;
    }
  }
  async changeFollowTone(midi: number, sound: SupportSound = "piano") {
    const ctx = this.context,
      generation = this.generation,
      tone = ++this.toneGeneration;
    if (!ctx || !this.capturing) return;
    if (sound === "piano")
      await this.piano.prepare(ctx, [{ midi, start: 0, duration: 1 }]);
    if (generation !== this.generation || tone !== this.toneGeneration) return;
    const voice =
      sound === "sine"
        ? sineVoice(ctx, midi, ctx.currentTime)
        : await this.piano.sustain(ctx, midi);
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
    options?: { accompanied?: boolean; sync?: AudioSync; sound?: SupportSound },
  ) {
    this.stop();
    const generation = this.generation;
    try {
      const ctx = await this.openInput(generation, fail);
      if (!ctx) return;
      const sync = effectiveSync(options?.sync);
      if (options?.accompanied && options.sound !== "sine")
        await this.piano.prepare(ctx, targets);
      if (generation !== this.generation) return;
      this.setMonitoring(monitorLevel);
      const stream = this.stream!;
      const timing = singingTiming(
        ctx.currentTime,
        ctx.sampleRate,
        sync,
        !!options?.accompanied,
      );
      const startFrame = timing.captureFrame,
        start = timing.heardStart,
        duration = durationOf(targets),
        frames: PitchFrame[] = [],
        chunks: Float32Array[] = [];
      if (options?.accompanied) {
        const voices =
          options.sound === "sine"
            ? playSine(ctx, targets, timing.outputStart)
            : await this.piano.playAlong(ctx, targets, timing.outputStart);
        if (generation !== this.generation) {
          voices.forEach((v) => v.stop());
          return;
        }
        this.voices = voices;
      }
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
          fail(
            "The microphone was disconnected. This attempt was not saved. Try again.",
          );
          return;
        }
        position?.(Math.min(duration, ctx.currentTime - start));
        const remaining = Math.min(
          3,
          Math.max(0, Math.ceil(start - ctx.currentTime)),
        );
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
  /** One continuous, metered performance with intentional gaps. The same
   * score and clock drive the piano, moving lane and isolated note windows. */
  async perform(
    music: { targets: Target[]; duration: number },
    prepare: (ctx: AudioContext) => Promise<(start: number) => void>,
    callbacks: {
      position: (time: number) => void;
      frame: (frame: PitchFrame) => void;
      result: (
        index: number,
        frames: PitchFrame[],
        pcm: Float32Array[],
        rate: number,
      ) => void;
      done: () => void;
      fail: (message: string) => void;
    },
    options: { preview: boolean; sync: AudioSync; monitorLevel: number },
  ) {
    this.stop();
    this.scheduledTrack = true;
    const generation = this.generation;
    const { preview, sync } = options;
    try {
      const ctx = preview
        ? await this.unlock()
        : await this.openInput(generation, callbacks.fail);
      if (!ctx || generation !== this.generation) return;
      if (preview) this.watchDevices(generation, callbacks.fail);
      const schedule = await prepare(ctx);
      if (generation !== this.generation) return;
      if (ctx.state !== "running") await ctx.resume();
      if (generation !== this.generation) return;
      const delay = sync.enabled
        ? (preview ? sync.playbackMs : sync.captureOutputMs) / 1000
        : Math.min(0.65, (ctx.baseLatency || 0) + (ctx.outputLatency || 0));
      const start = ctx.currentTime + 0.3;
      const heard = start + delay;
      const healthy = () =>
        ctx.state === "running" &&
        !this.stream
          ?.getAudioTracks()
          .some((t) => t.readyState === "ended" || t.muted);
      const interrupt = () => {
        this.stop();
        callbacks.fail(
          "Audio was interrupted. Check your sound and resume when ready.",
        );
      };
      let completed = 0;
      if (!preview) {
        this.setMonitoring(options.monitorLevel);
        const windows = music.targets.map((t) => ({
          startFrame: Math.ceil(
            (heard + t.start + (sync.enabled ? sync.inputMs / 1000 : 0)) *
              ctx.sampleRate,
          ),
          duration: t.duration,
        }));
        let frames: PitchFrame[] = [],
          pcm: Float32Array[] = [];
        this.connectCapture(
          ctx,
          0,
          1,
          (packet) => {
            if (!healthy()) {
              interrupt();
              return;
            }
            const index = packet.window!;
            const hz = this.detector.detect(packet.samples, ctx.sampleRate);
            frames.push({ time: packet.time, hz });
            pcm.push(packet.pcm);
            callbacks.frame({
              time: music.targets[index].start + packet.time,
              hz,
            });
            if (packet.done) {
              completed++;
              callbacks.result(index, frames, pcm, ctx.sampleRate);
              frames = [];
              pcm = [];
            }
          },
          callbacks.fail,
          windows,
        );
      }
      schedule(start);
      callbacks.position(ctx.currentTime - heard);
      this.timer = setInterval(() => {
        if (!healthy()) {
          interrupt();
          return;
        }
        const time = ctx.currentTime - heard;
        callbacks.position(Math.min(time, music.duration));
        if (time < music.duration) return;
        if (preview || completed === music.targets.length) {
          this.stop();
          callbacks.done();
        } else if (time > music.duration + 2) interrupt();
      }, 25);
    } catch (error) {
      if (generation !== this.generation) return;
      this.stop();
      throw error;
    }
  }
  /** One capture route and one sample clock for an entire uninterrupted pass. */
  async session(
    cues: SessionCue[],
    callbacks: {
      position: (p: SessionPosition) => void;
      frame: (index: number, f: PitchFrame) => void;
      result: (index: number, frames: PitchFrame[], recording: Blob) => void;
      done: () => void;
      fail: (message: string) => void;
    },
    options: { sync: AudioSync; monitorLevel: number },
  ) {
    this.stop();
    const generation = this.generation;
    const fail = callbacks.fail;
    try {
      if (!cues.length)
        throw new Error("There are no exercises left in this session.");
      const ctx = await this.openInput(generation, fail);
      if (!ctx) return;
      const pianoCues = cues.filter((c) => c.sound !== "sine");
      const allTargets = pianoCues.flatMap((c) => [
        ...c.targets,
        ...(c.referenceTargets ?? []),
        ...(c.between ?? []),
        ...(c.backing ?? []),
      ]);
      await this.piano.prepare(ctx, allTargets);
      await this.piano.prepareSustain(
        ctx,
        pianoCues
          .filter((c) => c.accompanied || c.sustainBacking)
          .flatMap((c) => c.backing ?? c.targets),
      );
      if (generation !== this.generation) return;
      const sync = effectiveSync(options.sync),
        windows = sessionTimeline(cues);
      const base = ctx.currentTime + 0.6;
      const outputDelay = sync.captureOutputMs / 1000;
      const captureWindows = windows.map((w) => ({
        startFrame: Math.ceil(
          (base + w.sing + sync.inputMs / 1000) * ctx.sampleRate,
        ),
        duration: w.duration,
      }));
      // Buffers/loops are prepared before assigning any time. Web Audio then
      // schedules all references independently of JS rendering and timers.
      for (const w of windows) {
        const cue = cues[w.index];
        const play = (targets: Target[], at: number, sustain = false) =>
          cue.sound === "sine"
            ? playSine(ctx, targets, at)
            : sustain
              ? this.piano.playAlong(ctx, targets, at)
              : this.piano.play(ctx, targets, at);
        const voices = await play(
          cue.referenceTargets ?? cue.targets,
          base + w.reference - outputDelay,
        );
        if (generation !== this.generation) {
          voices.forEach((v) => v.stop());
          return;
        }
        this.voices.push(...voices);
        if (cue.between?.length) {
          const between = await play(
            cue.between,
            base + w.referenceEnd - outputDelay,
          );
          if (generation !== this.generation) {
            between.forEach((v) => v.stop());
            return;
          }
          this.voices.push(...between);
        }
        if (cue.accompanied || cue.backing?.length) {
          const accompaniment = cue.backing ?? cue.targets;
          const held = await play(
            accompaniment,
            base + w.sing - outputDelay,
            cue.sustainBacking || cue.accompanied,
          );
          if (generation !== this.generation) {
            held.forEach((v) => v.stop());
            return;
          }
          this.voices.push(...held);
        }
      }
      this.setMonitoring(options.monitorLevel);
      const frames = new Map<number, PitchFrame[]>(),
        chunks = new Map<number, Float32Array[]>();
      let completed = 0;
      this.connectCapture(
        ctx,
        0,
        1,
        (packet) => {
          const index = packet.window!;
          const list = frames.get(index) || [],
            pcm = chunks.get(index) || [];
          const frame = {
            time: packet.time,
            hz: this.detector.detect(packet.samples, ctx.sampleRate),
          };
          list.push(frame);
          pcm.push(packet.pcm);
          frames.set(index, list);
          chunks.set(index, pcm);
          callbacks.frame(index, frame);
          if (packet.done) {
            completed++;
            callbacks.result(index, list, encodeWav(pcm, ctx.sampleRate));
            frames.delete(index);
            chunks.delete(index);
          }
        },
        fail,
        captureWindows,
      );
      const stream = this.stream!;
      this.timer = setInterval(() => {
        if (
          ctx.state !== "running" ||
          stream
            .getAudioTracks()
            .some((t) => t.readyState === "ended" || t.muted)
        ) {
          this.stop();
          fail(
            "Audio was interrupted. Completed attempts are saved; resume the session to retry the current sequence.",
          );
          return;
        }
        const p = sessionPosition(windows, ctx.currentTime - base);
        callbacks.position(p);
        // Wait for the worklet's final packets, even after a stalled UI.
        if (p.phase === "finished" && completed === cues.length) {
          this.stop();
          callbacks.done();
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
    if (generation !== this.generation) return;
    this.watchDevices(generation, fail);
    const buffer = await ctx.decodeAudioData(await recording.arrayBuffer());
    if (generation !== this.generation) return;
    const source = ctx.createBufferSource(),
      gain = ctx.createGain();
    source.buffer = buffer;
    gain.gain.value = peakGain(buffer, loadVolume());
    source.connect(gain);
    gain.connect(ctx.destination);
    const start = ctx.currentTime;
    const outputDelay = effectiveSync().playbackMs / 1000;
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
    source.start();
    this.timer = setInterval(() => {
      if (ctx.state !== "running") {
        this.stop();
        fail("Playback was interrupted. Try again.");
        return;
      }
      const heard = ctx.currentTime - start - outputDelay;
      tick(Math.max(0, Math.min(buffer.duration, heard)));
      if (heard >= buffer.duration) {
        this.stop();
        done();
      }
    }, 25);
  }
}
export function audioError(error: unknown) {
  if (error instanceof DOMException) {
    if (error.name === "NotAllowedError")
      return "Microphone access is blocked. Allow the microphone in your browser’s site settings and try again.";
    if (error.name === "NotFoundError")
      return "No microphone found. Connect a microphone and try again.";
    if (error.name === "NotReadableError")
      return "Another app is using the microphone. Close it and try again.";
  }
  return error instanceof Error
    ? error.message
    : "Audio could not start. Try again.";
}
