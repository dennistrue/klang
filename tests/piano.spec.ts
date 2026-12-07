import { test, expect } from "@playwright/test";
import { fixedRoundOrder } from "./helpers";
test.beforeEach(async ({ page }) => fixedRoundOrder(page));
import { PitchDetector } from "pitchy";
import { pianoSample } from "../src/core/piano";
import { EXERCISES, makeTargets, midiToHz } from "../src/core/exercises";

test("reference plays sampled piano at the correct pitch and releases each note", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const state = window as unknown as {
      pianoSources: AudioBufferSourceNode[];
      oscillators: number;
      ended: number;
    };
    state.pianoSources = [];
    state.oscillators = 0;
    state.ended = 0;
    const bufferSource = AudioContext.prototype.createBufferSource;
    const oscillator = AudioContext.prototype.createOscillator;
    AudioContext.prototype.createBufferSource = function () {
      const source = bufferSource.call(this);
      state.pianoSources.push(source);
      source.addEventListener("ended", () => state.ended++);
      return source;
    };
    AudioContext.prototype.createOscillator = function () {
      state.oscillators++;
      return oscillator.call(this);
    };
  });
  await page.goto("./#oevelse/melody");
  await page.getByRole("button", { name: "Afspil reference" }).click();
  await expect(
    page.getByRole("heading", { name: "Nu er det din tur" }),
  ).toBeVisible({ timeout: 10000 });
  await expect
    .poll(() =>
      page.evaluate(() => (window as unknown as { ended: number }).ended),
    )
    .toBe(5);
  const rendered = await page.evaluate(async () => {
    const state = window as unknown as {
      pianoSources: AudioBufferSourceNode[];
      oscillators: number;
      ended: number;
    };
    return {
      oscillators: state.oscillators,
      notes: await Promise.all(
        state.pianoSources.map(async (original) => {
          const context = new OfflineAudioContext(1, 48000, 48000),
            source = context.createBufferSource();
          source.buffer = original.buffer;
          source.playbackRate.value = original.playbackRate.value;
          source.connect(context.destination);
          source.start();
          const result = await context.startRendering();
          return Array.from(result.getChannelData(0).slice(12000, 16096));
        }),
      ),
    };
  });
  expect(rendered.oscillators).toBe(0);
  expect(rendered.notes).toHaveLength(5);
  const detector = PitchDetector.forFloat32Array(4096);
  const targets = makeTargets(EXERCISES[6], { low: 55, high: 67 });
  rendered.notes.forEach((samples, i) => {
    const [hz, clarity] = detector.findPitch(Float32Array.from(samples), 48000);
    expect(clarity).toBeGreaterThan(0.95);
    expect(
      Math.abs(1200 * Math.log2(hz / midiToHz(targets[i].midi))),
    ).toBeLessThan(12);
  });
});

test("all piano samples are available offline and every supported pitch renders in tune", async ({
  page,
  context,
}) => {
  await page.goto("./#oevelser");
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await context.setOffline(true);
  const notes = Array.from({ length: 49 }, (_, i) => ({
    ...pianoSample(i + 36),
    midi: i + 36,
  }));
  const rendered = await page.evaluate(async (notes) => {
    const decoder = new OfflineAudioContext(1, 48000, 48000),
      buffers = new Map<string, AudioBuffer>();
    for (const note of notes) {
      if (!buffers.has(note.file)) {
        const data = await fetch(`audio/piano/${note.file}`).then((r) => {
          if (!r.ok) throw Error("Missing sample");
          return r.arrayBuffer();
        });
        buffers.set(note.file, await decoder.decodeAudioData(data));
      }
    }
    const output = [];
    for (const note of notes) {
      const context = new OfflineAudioContext(1, 24000, 48000),
        source = context.createBufferSource();
      source.buffer = buffers.get(note.file)!;
      source.playbackRate.value = note.playbackRate;
      source.connect(context.destination);
      source.start();
      const buffer = await context.startRendering();
      output.push(Array.from(buffer.getChannelData(0).slice(12000, 16096)));
    }
    return output;
  }, notes);
  const detector = PitchDetector.forFloat32Array(4096);
  rendered.forEach((samples, i) => {
    const [hz, clarity] = detector.findPitch(Float32Array.from(samples), 48000);
    expect(clarity, `MIDI ${i + 36} clarity`).toBeGreaterThan(0.95);
    expect(
      Math.abs(1200 * Math.log2(hz / midiToHz(i + 36))),
      `MIDI ${i + 36} tuning`,
    ).toBeLessThan(12);
  });
});

test("failed piano loading offers retry and never advances to singing", async ({
  browser,
}) => {
  const context = await browser.newContext({ serviceWorkers: "block" }),
    page = await context.newPage();
  await page.route("**/audio/piano/*.mp3", (route) =>
    route.fulfill({ status: 503, body: "Unavailable" }),
  );
  await page.goto(test.info().project.use.baseURL + "#oevelse/match");
  await page.getByRole("button", { name: "Afspil reference" }).click();
  await expect(page.getByRole("alert")).toContainText(
    "Klavertonerne kunne ikke indlæses",
  );
  await expect(page.getByRole("button", { name: "Syng nu" })).toHaveCount(0);
  await page.unroute("**/audio/piano/*.mp3");
  await page.getByRole("button", { name: "Afspil reference" }).click();
  await expect(
    page.getByRole("heading", { name: "Nu er det din tur" }),
  ).toBeVisible({ timeout: 7000 });
  await context.close();
});

test("stopping while piano samples load cancels the reference", async ({
  browser,
}) => {
  const context = await browser.newContext({ serviceWorkers: "block" }),
    page = await context.newPage();
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  let requested!: () => void;
  const requestSeen = new Promise<void>((resolve) => {
    requested = resolve;
  });
  await page.route("**/audio/piano/*.mp3", async (route) => {
    requested();
    await gate;
    await route.continue();
  });
  await page.goto(test.info().project.use.baseURL + "#oevelse/match");
  await page.getByRole("button", { name: "Afspil reference" }).click();
  await requestSeen;
  await page.getByRole("button", { name: "Stop afspilning" }).click();
  release();
  await page.waitForResponse((response) => response.url().endsWith(".mp3"));
  await page.waitForTimeout(3500);
  await expect(
    page.getByRole("heading", { name: "Lyt til tonen" }),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Syng nu" })).toHaveCount(0);
  await context.close();
});
