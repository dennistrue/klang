import type { Page } from "@playwright/test";
export async function synthesizeMic(
  page: Page,
  hz: number | number[] = 277.18263,
  rightOnly = false,
) {
  await page.addInitScript(
    ({ hz, rightOnly }) => {
      const state = window as unknown as { stoppedTracks: number };
      state.stoppedTracks = 0;
      let recording = 0;
      Object.defineProperty(navigator.mediaDevices, "getUserMedia", {
        configurable: true,
        value: async () => {
          const context = new AudioContext(),
            oscillator = context.createOscillator(),
            gain = context.createGain(),
            destination = context.createMediaStreamDestination();
          oscillator.frequency.value = Array.isArray(hz)
            ? hz[Math.min(recording++, hz.length - 1)]
            : hz;
          gain.gain.value = 0.2;
          oscillator.connect(gain);
          if (rightOnly) {
            const stereo = context.createChannelMerger(2);
            gain.connect(stereo, 0, 1);
            stereo.connect(destination);
          } else gain.connect(destination);
          await context.resume();
          oscillator.start();
          destination.stream.getTracks().forEach((track) => {
            Object.defineProperty(track, "label", { value: "Testmikrofon" });
            const original = track.stop.bind(track);
            track.stop = () => {
              original();
              state.stoppedTracks++;
              oscillator.stop();
              void context.close();
            };
          });
          return destination.stream;
        },
      });
    },
    { hz, rightOnly },
  );
}

export async function fixedRoundOrder(page: Page) {
  await page.addInitScript(() => {
    Math.random = () => 0.999999;
    localStorage.setItem("klang.practice-mode.v1", "fixed");
  });
}

/** Use a controlled source for sample-exact measurements. Chromium's bridge
 * between two real-time contexts can insert silent PCM blocks as their clocks
 * drift. Keep the oscillator on the capture clock in these tests. Only our
 * synthetic stream is substituted, before downmixing, monitoring, the real
 * worklet, detection and scoring. The ordinary synthesizeMic tests above
 * exercise the native MediaStream bridge separately. */
export type ClockMic = {
  testVoice?: {
    context: AudioContext;
    oscillator: OscillatorNode;
    gain: GainNode;
  };
  micCalls: number;
  stoppedTracks: number;
};
export async function sampleClockMic(
  page: Page,
  { hz = 900, level = 0.18, rightOnly = false } = {},
) {
  await page.addInitScript(
    ({ hz, level, rightOnly }) => {
      const state = window as unknown as ClockMic;
      state.micCalls = 0;
      state.stoppedTracks = 0;
      const inputs = new WeakMap<
        MediaStream,
        (ctx: AudioContext) => AudioNode
      >();
      const native = AudioContext.prototype.createMediaStreamSource;
      AudioContext.prototype.createMediaStreamSource = function (stream) {
        const input = inputs.get(stream);
        return input
          ? (input(this) as MediaStreamAudioSourceNode)
          : native.call(this, stream);
      };
      Object.defineProperty(navigator.mediaDevices, "getUserMedia", {
        configurable: true,
        value: async () => {
          state.micCalls++;
          const handle = new AudioContext();
          const { stream } = handle.createMediaStreamDestination();
          let voice: ClockMic["testVoice"];
          inputs.set(stream, (context) => {
            const oscillator = context.createOscillator(),
              gain = context.createGain();
            voice = state.testVoice = { context, oscillator, gain };
            oscillator.frequency.value = hz;
            gain.gain.value = level;
            oscillator.connect(gain);
            oscillator.start();
            if (!rightOnly) return gain;
            const stereo = context.createChannelMerger(2);
            gain.connect(stereo, 0, 1);
            return stereo;
          });
          const [track] = stream.getTracks();
          Object.defineProperty(track, "label", { value: "Testmikrofon" });
          const stop = track.stop.bind(track);
          track.stop = () => {
            state.stoppedTracks++;
            stop();
            voice?.oscillator.stop();
            if (state.testVoice === voice) state.testVoice = undefined;
            inputs.delete(stream);
            void handle.close();
          };
          return stream;
        },
      });
    },
    { hz, level, rightOnly },
  );
}
