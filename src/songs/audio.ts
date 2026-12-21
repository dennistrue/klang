import { loadVolume, setAudioMode } from "../core/audioSettings";
import { pianoSample } from "../core/piano";
import { countNote } from "./accompaniment";
import { fetchKey, strike, type Key } from "../core/grand";
import { VoiceDetector } from "../core/pitch";
import type { CapturePacket } from "../core/capture";
import captureUrl from "../core/capture.worklet.ts?worker&url";
import type { PitchFrame } from "../core/scoring";
import { effectiveSync } from "../core/sync";
import {
  cyclePosition,
  pickup,
  atTime,
  type Sequence,
  type Window,
} from "./sequence";
import { outcome, type Outcome } from "./progress";

type Callbacks = {
  playing: () => void;
  line: (row: Outcome) => void;
  frame: (frame: PitchFrame) => void;
  done: () => void;
  fail: (message: string) => void;
};
export type Resume = { time: number; next: number };
// Playback and microphone always share a clock. A pause drops the unfinished
// line. Give it a fresh count-in on resume and never regrade completed lines.
export function resumeAt(plan: Sequence, time: number, next: number) {
  const n = plan.windows.length;
  if (!n || (!plan.mix.loop && next === n)) return { time, next };
  const cycle = Math.floor(next / n);
  const win = plan.windows[next % n];
  const count = Math.min(3, plan.song.bar);
  const before = cycle * plan.body + win.begin - count * plan.beat - 0.05;
  return { time: Math.min(time, Math.max(0, before)), next };
}
export function audioOffset(
  plan: Sequence,
  ctx: Pick<AudioContext, "baseLatency" | "outputLatency">,
  sync: ReturnType<typeof effectiveSync>,
) {
  const estimate = Math.min(
    0.65,
    Math.max(0, (ctx.baseLatency || 0) + (ctx.outputLatency || 0)),
  );
  const output = sync.enabled
    ? (plan.preview ? sync.playbackMs : sync.captureOutputMs) / 1000
    : estimate;
  return { output, input: output + sync.inputMs / 1000 };
}
// Keep only the keys used by the current selection on this screen.
export class SongAudio {
  private keys = new Map<string, Key>();
  private previewBus?: GainNode;
  private previewMelody = true;
  // Only an unscored Preview can change the guide mid-phrase.
  setPreviewMelody(enabled: boolean) {
    this.previewMelody = enabled;
    const bus = this.previewBus;
    if (bus)
      bus.gain.setTargetAtTime(enabled ? 1 : 0, bus.context.currentTime, 0.009);
  }

  private cancel?: () => void;
  private readTime?: () => number;
  private next = 0;
  private token = 0;
  stop() {
    this.token++;
    this.cancel?.();
    this.cancel = undefined;
    this.readTime = undefined;
    this.previewBus = undefined;
  }
  time() {
    return this.readTime?.() ?? 0;
  }
  pause(plan: Sequence) {
    const saved = resumeAt(plan, this.time(), this.next);
    this.stop();
    return saved;
  }
  async play(
    plan: Sequence,
    id: string,
    cb: Callbacks,
    resume: Resume = { time: 0, next: 0 },
  ) {
    this.stop();
    this.next = resume.next;
    const token = this.token;
    const valid = () => token === this.token;
    let ctx: AudioContext | undefined,
      media: MediaStream | undefined,
      timer = 0;
    const nodes = new Set<AudioWorkletNode>();
    const interrupt = () =>
      fail(
        "Audio was interrupted. Your completed lines are saved. Check your headphones and try again.",
      );
    const fail = (message: string) => {
      if (valid()) {
        this.stop();
        cb.fail(message);
      }
    };
    let message = "Audio could not start. Tap again in Safari or Chrome.";
    this.cancel = () => {
      clearInterval(timer);
      navigator.mediaDevices?.removeEventListener("devicechange", interrupt);
      for (const node of nodes) {
        node.port.onmessage = null;
        node.port.close();
        node.disconnect();
      }
      nodes.clear();
      media?.getTracks().forEach((t) => t.stop());
      if (ctx) {
        ctx.onstatechange = null;
        void ctx.close().catch(() => {});
      }
      setAudioMode("playback");
    };
    try {
      setAudioMode(plan.preview ? "playback" : "play-and-record");
      const ac = (ctx = new AudioContext({ latencyHint: "interactive" }));
      await ac.resume();
      if (!valid()) return;
      if (!plan.preview) {
        message =
          "Microphone access is needed for scores. Allow it in your browser or choose Preview.";
        if (!navigator.mediaDevices?.getUserMedia)
          throw Error("Microphone unavailable");
        media = await navigator.mediaDevices.getUserMedia({
          video: false,
          audio: {
            echoCancellation: false,
            autoGainControl: false,
            noiseSuppression: false,
          },
        });
        if (!valid()) {
          media.getTracks().forEach((t) => t.stop());
          return;
        }
        if (!media.getAudioTracks().length) throw Error("No input");
        for (const track of media.getAudioTracks())
          track.addEventListener("ended", interrupt);
        message =
          "Live pitch needs audio processing. Try opening the app in Safari or Chrome.";
        await ac.audioWorklet.addModule(captureUrl);
        if (!valid()) return;
      }
      message =
        "Could not load the piano. Open Pitch Story online once to finish the download.";
      const files = new Set(plan.events.map((e) => pianoSample(e.midi).file));
      for (const name of this.keys.keys())
        if (!files.has(name)) this.keys.delete(name);
      const queue = [...files].filter((k) => !this.keys.has(k));
      const load = async () => {
        while (valid() && queue.length) {
          const k = queue.shift()!;
          const key = await fetchKey(ac, k);
          if (valid()) this.keys.set(k, key);
        }
      };
      await Promise.all([load(), load(), load()]);
      if (!valid()) return;
      message = "Audio stopped. Check your headphones and try again.";
      if (ac.state !== "running") await ac.resume();
      if (!valid()) return;
      const source = media ? ac.createMediaStreamSource(media) : null;
      const sync = effectiveSync(),
        latency = audioOffset(plan, ac, sync);
      const bus = ac.createGain(),
        limiter = ac.createDynamicsCompressor();
      limiter.threshold.value = -5;
      limiter.knee.value = 4.5;
      limiter.ratio.value = 8;
      limiter.attack.value = 0.001;
      limiter.release.value = 0.082;
      // Softer upper partials in the left hand and chords keep the
      // foreground melody distinct, including on a phone speaker.
      const chords = ac.createBiquadFilter(),
        melody = ac.createGain();
      chords.type = "highshelf";
      chords.frequency.value = 1650;
      chords.gain.value = -5;
      chords.connect(bus);
      melody.connect(bus);
      if (plan.preview) {
        this.previewBus = melody;
        melody.gain.value = this.previewMelody ? 1 : 0;
      }
      bus.connect(limiter);
      limiter.connect(ac.destination);
      const level = (loadVolume() * 0.93) / 0.85;
      const start = ac.currentTime + 0.3,
        zero = start - resume.time;
      bus.gain.setValueAtTime(0, start);
      bus.gain.linearRampToValueAtTime(level, start + 0.018);
      if (!plan.mix.loop) {
        const end = zero + plan.duration;
        bus.gain.setValueAtTime(level, Math.max(start + 0.02, end - 0.46));
        bus.gain.linearRampToValueAtTime(0, Math.max(start + 0.03, end));
      }
      this.readTime = () =>
        Math.max(resume.time, ac.currentTime - zero - latency.output);
      const detector = new VoiceDetector();
      const initial = cyclePosition(plan, resume.time);
      const rejoinReference = !atTime(plan, initial.position).phase.sing;
      let cycle = initial.cycle,
        cursor = 0;
      let captureCycle = cycle;
      const outputOK = () =>
        ac.state === "running" &&
        !media
          ?.getAudioTracks()
          .some((t) => t.readyState === "ended" || t.muted);
      // One queue per cycle. The worklet, not requestAnimationFrame, determines
      // which samples belong to a line, even when the main thread is busy.
      const connect = (iteration: number) => {
        if (!source) return;
        const windows = plan.windows.filter(
          (_, i) => iteration * plan.windows.length + i >= resume.next,
        );
        if (!windows.length) return;
        const base = zero + iteration * plan.body + latency.input;
        const node = new AudioWorkletNode(ac, "klang-capture", {
          numberOfInputs: 1,
          numberOfOutputs: 1,
          outputChannelCount: [1],
          channelCount: 1,
          channelCountMode: "explicit",
          channelInterpretation: "speakers",
          processorOptions: {
            windows: windows.map((w) => ({
              startFrame: Math.ceil((base + w.begin) * ac.sampleRate),
              duration: w.duration,
            })),
          },
        });
        const take = id + "-" + iteration;
        let frames: PitchFrame[] = [];
        node.onprocessorerror = interrupt;
        node.port.onmessage = ({ data }: MessageEvent<CapturePacket>) => {
          if (!valid()) return;
          if (!outputOK()) {
            interrupt();
            return;
          }
          const win: Window = windows[data.window!];
          const hz = detector.detect(data.samples, ac.sampleRate);
          frames.push({ time: data.time, hz });
          cb.frame({ time: win.begin + data.time, hz });
          if (data.done) {
            this.next++;
            cb.line(outcome(plan.song, plan.mix, sync, win, take, frames));
            frames = [];
            if (data.window === windows.length - 1) {
              nodes.delete(node);
              node.port.onmessage = null;
              node.port.close();
              source.disconnect(node);
              node.disconnect();
            }
          }
        };
        nodes.add(node);
        source.connect(node);
        node.connect(ac.destination);
      };
      // Re-enter a joined line after pausing, with the same count a fresh
      // selection would get. Do not send the preceding guide to the speaker.
      const restart = plan.windows[resume.next % plan.windows.length];
      let guideFrom = 0;
      if (restart && resume.time > 0) {
        const first =
          zero +
          Math.floor(resume.next / plan.windows.length) * plan.body +
          restart.begin;
        const count = Math.min(3, plan.song.bar);
        if (
          first - start <= count * plan.beat + 0.06 &&
          !plan.phases.some((p) => p.first === restart.part.begin)
        ) {
          guideFrom = first;
          for (let q = 1; q <= count; q++) {
            strike(
              ac,
              bus,
              this.keys,
              countNote(plan.song, plan.mix.key, 0, q),
              first - q * plan.beat,
            );
          }
        }
      }
      const pump = () => {
        if (!valid()) return;
        if (!outputOK()) {
          interrupt();
          return;
        }
        const now = ac.currentTime;
        // WebKit can deliver more than three seconds of audio between
        // timer callbacks. Queue the piano ahead on the audio clock. The guide,
        // pause and stop act on the buses/context and remain immediate.
        const horizon = now + 8;
        if (
          source &&
          (plan.mix.loop || captureCycle === 0) &&
          zero + captureCycle * plan.body <= now + 3
        )
          connect(captureCycle++);
        while (cursor < plan.events.length) {
          const event = plan.events[cursor];
          const at = zero + pickup + cycle * plan.body + event.at * plan.beat;
          if (at > horizon) break;
          const begin = Math.max(start, ac.currentTime + 0.003, at);
          if (at >= start && at < ac.currentTime - 0.15) {
            interrupt();
            return;
          }
          if (
            event.kind === "chord" ||
            (event.kind === "count" && at >= start) ||
            (event.kind === "melody" &&
              at + 1e-6 >= guideFrom &&
              (at >= start || rejoinReference))
          ) {
            const output =
              event.kind === "chord"
                ? chords
                : event.kind === "melody"
                  ? melody
                  : bus;
            strike(ac, output, this.keys, event, begin, begin - at);
          }
          cursor++;
          if (plan.mix.loop && cursor === plan.events.length) {
            cursor = 0;
            cycle++;
          }
        }
        const elapsed = this.time();
        if (!plan.mix.loop && elapsed >= plan.duration) {
          if (this.next >= plan.windows.length) {
            this.stop();
            cb.done();
          } else if (elapsed > plan.duration + 2) interrupt();
        }
      };
      ac.onstatechange = () => {
        if (ac.state !== "running") interrupt();
      };
      if (source)
        navigator.mediaDevices.addEventListener?.("devicechange", interrupt);
      timer = window.setInterval(pump, 100);
      pump();
      if (valid()) cb.playing();
    } catch {
      fail(message);
    }
  }
}
