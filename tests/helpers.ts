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
