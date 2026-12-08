import { test, expect } from "@playwright/test";
import { PitchDetector } from "pitchy";
import { synthesizeMic, fixedRoundOrder } from "./helpers";
import type { Page } from "@playwright/test";
import { sustainLoop } from "../src/core/sustain";
import { pianoSample } from "../src/core/piano";
import { midiToHz } from "../src/core/exercises";

async function observeAudio(page: Page) {
  await page.addInitScript(() => {
    const state = window as unknown as {
      sources: AudioBufferSourceNode[];
      ended: number;
      stoppedSources: number;
      monitorTaps: AnalyserNode[];
      monitorConnections: number;
      monitorDisconnects: number;
    };
    state.sources = [];
    state.ended = 0;
    state.stoppedSources = 0;
    state.monitorTaps = [];
    state.monitorConnections = 0;
    state.monitorDisconnects = 0;
    const bufferSource = AudioContext.prototype.createBufferSource;
    AudioContext.prototype.createBufferSource = function () {
      const source = bufferSource.call(this);
      state.sources.push(source);
      source.addEventListener("ended", () => state.ended++);
      const stop = source.stop.bind(source);
      source.stop = (when?: number) => {
        state.stoppedSources++;
        stop(when);
      };
      return source;
    };
    const compressor = AudioContext.prototype.createDynamicsCompressor;
    AudioContext.prototype.createDynamicsCompressor = function () {
      const node = compressor.call(this),
        tap = this.createAnalyser();
      tap.fftSize = 4096;
      node.connect(tap);
      state.monitorTaps.push(tap);
      const connect = node.connect.bind(node),
        disconnect = node.disconnect.bind(node);
      node.connect = ((...args: Parameters<typeof node.connect>) => {
        state.monitorConnections++;
        return connect(...args);
      }) as typeof node.connect;
      node.disconnect = (() => {
        state.monitorDisconnects++;
        disconnect();
      }) as typeof node.disconnect;
      return node;
    };
  });
}
test("step zero sustains piano offline, detects voice independently, changes tones and stops all audio", async ({
  page,
  context,
}) => {
  test.setTimeout(40000);
  await fixedRoundOrder(page);
  await synthesizeMic(page, 293.66477);
  await observeAudio(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("./#oevelser");
  await page
    .getByRole("button", { name: "Choose Sing along", exact: true })
    .click();
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await context.setOffline(true);
  await page.reload();
  await expect(
    page.getByRole("button", { name: "Start singing along" }),
  ).toBeDisabled();
  await page.getByRole("checkbox", { name: "I’m wearing headphones" }).check();
  await page.getByRole("button", { name: "Start singing along" }).click();
  await expect(
    page.locator(".follow-notes > div").last().locator("strong"),
  ).toHaveText("D4", { timeout: 8000 });
  await expect(
    page.locator(".follow-notes > div").first().locator("strong"),
  ).toHaveText("C♯4");
  await expect(page.locator(".follow-direction")).toContainText("lower");
  await expect(page.locator(".microphone-status")).toHaveText(
    "Microphone: Testmikrofon",
  );
  const stopBox = await page
    .getByRole("button", { name: "Stop the note" })
    .boundingBox();
  const tunerBox = await page.locator(".follow-notes").boundingBox();
  expect(stopBox!.y + stopBox!.height).toBeLessThanOrEqual(844);
  expect(tunerBox!.y).toBeGreaterThanOrEqual(0);
  expect(tunerBox!.y + tunerBox!.height).toBeLessThan(stopBox!.y);
  expect(
    await page.evaluate(
      () =>
        (window as unknown as { monitorConnections: number })
          .monitorConnections,
    ),
  ).toBe(0);
  const rendered = await page.evaluate(async () => {
    const source = (
      window as unknown as { sources: AudioBufferSourceNode[] }
    ).sources.at(-1)!;
    const ctx = new OfflineAudioContext(1, 48000 * 3, 48000),
      copy = ctx.createBufferSource();
    copy.buffer = source.buffer;
    copy.loop = true;
    copy.playbackRate.value = source.playbackRate.value;
    copy.connect(ctx.destination);
    copy.start();
    const audio = await ctx.startRendering();
    return {
      loop: source.loop,
      windows: [0.2, 0.75, 1.5, 2.4].map((t) =>
        Array.from(
          audio
            .getChannelData(0)
            .slice(Math.round(t * 48000), Math.round(t * 48000) + 4096),
        ),
      ),
    };
  });
  expect(rendered.loop).toBe(true);
  const detector = PitchDetector.forFloat32Array(4096);
  for (const window of rendered.windows) {
    const [hz, clarity] = detector.findPitch(Float32Array.from(window), 48000);
    expect(clarity).toBeGreaterThan(0.9);
    expect(Math.abs(1200 * Math.log2(hz / 277.18263))).toBeLessThan(15);
  }
  await page
    .getByRole("button", { name: "Voice monitoring", exact: true })
    .click();
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          (window as unknown as { monitorConnections: number })
            .monitorConnections,
      ),
    )
    .toBe(1);
  await page.getByRole("slider", { name: "Monitoring volume" }).fill("30");
  await expect
    .poll(() =>
      page.evaluate(() => {
        const analyser = (
          window as unknown as { monitorTaps: AnalyserNode[] }
        ).monitorTaps.at(-1)!;
        const data = new Float32Array(4096);
        analyser.getFloatTimeDomainData(data);
        return Math.sqrt(data.reduce((sum, n) => sum + n * n, 0) / data.length);
      }),
    )
    .toBeGreaterThan(0.01);
  await page.screenshot({
    path: "test-results/follow-mobile.png",
    fullPage: true,
    animations: "disabled",
  });
  const monitorAudio = await page.evaluate(() => {
    const analyser = (
      window as unknown as { monitorTaps: AnalyserNode[] }
    ).monitorTaps.at(-1)!;
    const data = new Float32Array(4096);
    analyser.getFloatTimeDomainData(data);
    return { data: Array.from(data), rate: analyser.context.sampleRate };
  });
  const [monitorHz] = detector.findPitch(
    Float32Array.from(monitorAudio.data),
    monitorAudio.rate,
  );
  expect(Math.abs(1200 * Math.log2(monitorHz / 293.66477))).toBeLessThan(3);
  await page
    .getByRole("button", { name: "Voice monitoring", exact: true })
    .click();
  expect(
    await page.evaluate(
      () =>
        (window as unknown as { monitorDisconnects: number })
          .monitorDisconnects,
    ),
  ).toBeGreaterThan(0);
  await page
    .getByRole("button", { name: "Choose the note G♯3", exact: true })
    .click();
  await expect(
    page.locator(".follow-notes > div").first().locator("strong"),
  ).toHaveText("G♯3");
  await expect
    .poll(() =>
      page.evaluate(() => (window as unknown as { ended: number }).ended),
    )
    .toBe(1);
  expect(
    await page.evaluate(
      () => (window as unknown as { stoppedTracks: number }).stoppedTracks,
    ),
  ).toBe(0);
  await page.getByRole("button", { name: "Stop the note" }).click();
  await expect(page.locator(".microphone-status")).toHaveCount(0);
  // Closing an AudioContext can suppress pending `ended` events. Check both
  // explicit source cancellation and the closed audio graph instead.
  await expect
    .poll(() =>
      page.evaluate(
        () => (window as unknown as { stoppedSources: number }).stoppedSources,
      ),
    )
    .toBe(2);
  expect(
    await page.evaluate(() =>
      (window as unknown as { sources: AudioBufferSourceNode[] }).sources.every(
        (s) => s.context.state === "closed",
      ),
    ),
  ).toBe(true);
  expect(
    await page.evaluate(
      () => (window as unknown as { stoppedTracks: number }).stoppedTracks,
    ),
  ).toBe(1);
  expect(
    await page.evaluate(() => localStorage.getItem("klang.history.v1")),
  ).toBeNull();
  for (const width of [320, 390, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  }
  await page
    .getByRole("button", { name: "Ready to find the note yourself" })
    .click();
  await expect(page.locator(".lesson-meta")).toContainText("Find a note");
});

test("continuous piano loops stay in tune through seams across the supported register", async ({
  page,
}) => {
  await page.goto("./#oevelser");
  // Run the production loop builder against the real decoded sample bank.
  await page.addScriptTag({
    content: `window.makeLoop = ${sustainLoop.toString()}`,
  });
  const notes = Array.from({ length: 49 }, (_, i) => ({
    ...pianoSample(i + 36),
    targetMidi: i + 36,
  }));
  const rendered = await page.evaluate(async (notes) => {
    const makeLoop = (
      window as unknown as {
        makeLoop: (
          channels: Float32Array[],
          rate: number,
          hz: number,
        ) => Float32Array[];
      }
    ).makeLoop;
    const decoder = new OfflineAudioContext(1, 48000, 48000),
      buffers = new Map<string, AudioBuffer>();
    const output = [];
    for (const note of notes) {
      if (!buffers.has(note.file)) {
        const data = await fetch(`audio/piano/${note.file}`).then((r) =>
          r.arrayBuffer(),
        );
        const sample = await decoder.decodeAudioData(data);
        const channels = makeLoop(
          Array.from({ length: sample.numberOfChannels }, (_, i) =>
            sample.getChannelData(i),
          ),
          sample.sampleRate,
          440 * 2 ** ((note.midi + note.tuningCents / 100 - 69) / 12),
        );
        const held = decoder.createBuffer(
          channels.length,
          channels[0].length,
          sample.sampleRate,
        );
        channels.forEach((c, i) => held.getChannelData(i).set(c));
        buffers.set(note.file, held);
      }
      const context = new OfflineAudioContext(1, 48000 * 3, 48000),
        source = context.createBufferSource();
      source.buffer = buffers.get(note.file)!;
      source.playbackRate.value = note.playbackRate;
      source.loop = true;
      source.connect(context.destination);
      source.start();
      const audio = (await context.startRendering()).getChannelData(0);
      const seam = source.buffer.duration / note.playbackRate;
      output.push({
        midi: note.targetMidi,
        windows: [0.2, seam - 0.04, 2 * seam - 0.02].map((t) =>
          Array.from(
            audio.slice(Math.round(t * 48000), Math.round(t * 48000) + 4096),
          ),
        ),
      });
    }
    return output;
  }, notes);
  const detector = PitchDetector.forFloat32Array(4096);
  for (const note of rendered)
    for (const samples of note.windows) {
      const [hz, clarity] = detector.findPitch(
        Float32Array.from(samples),
        48000,
      );
      expect(clarity, `MIDI ${note.midi} clarity`).toBeGreaterThan(0.9);
      expect(
        Math.abs(1200 * Math.log2(hz / midiToHz(note.midi))),
        `MIDI ${note.midi} tuning`,
      ).toBeLessThan(15);
    }
});

test("leaving while a continuous tone loads releases the mic and never starts late audio", async ({
  browser,
}) => {
  const context = await browser.newContext({ serviceWorkers: "block" }),
    page = await context.newPage();
  await synthesizeMic(page);
  await observeAudio(page);
  let release!: () => void, requested!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const requestSeen = new Promise<void>((resolve) => {
    requested = resolve;
  });
  await page.route("**/audio/piano/*.mp3", async (route) => {
    requested();
    await gate;
    await route.continue();
  });
  await page.goto(test.info().project.use.baseURL + "#oevelse/follow");
  await page.getByRole("checkbox", { name: "I’m wearing headphones" }).check();
  await page.getByRole("button", { name: "Start singing along" }).click();
  await requestSeen;
  await page.getByRole("button", { name: "Exit warm-up" }).click();
  const response = page.waitForResponse((r) => r.url().endsWith(".mp3"));
  release();
  await response;
  await expect(page.locator(".exercise-option")).toHaveCount(12);
  await page.waitForTimeout(300);
  expect(
    await page.evaluate(
      () =>
        (window as unknown as { sources: AudioBufferSourceNode[] }).sources
          .length,
    ),
  ).toBe(0);
  expect(
    await page.evaluate(
      () => (window as unknown as { stoppedTracks: number }).stoppedTracks,
    ),
  ).toBe(1);
  expect(
    await page.evaluate(() => localStorage.getItem("klang.history.v1")),
  ).toBeNull();
  await context.close();
});

test("medhør requires headphones, resets on reload, and route changes stop a running intro", async ({
  page,
}) => {
  await synthesizeMic(page);
  await observeAudio(page);
  await page.goto("./#oevelse/follow");
  await expect(
    page.getByRole("button", { name: "Voice monitoring", exact: true }),
  ).toBeDisabled();
  await page.getByRole("checkbox", { name: "I’m wearing headphones" }).check();
  await page
    .getByRole("button", { name: "Voice monitoring", exact: true })
    .click();
  await page.reload();
  await expect(
    page.getByRole("checkbox", { name: "I’m wearing headphones" }),
  ).not.toBeChecked();
  await expect(
    page.getByRole("button", { name: "Voice monitoring", exact: true }),
  ).toHaveAttribute("aria-pressed", "false");
  await page.getByRole("checkbox", { name: "I’m wearing headphones" }).check();
  await page
    .getByRole("button", { name: "Voice monitoring", exact: true })
    .click();
  await page.getByRole("button", { name: "Start singing along" }).click();
  await expect(page.locator(".follow-direction")).toContainText("There it is", {
    timeout: 8000,
  });
  await page.evaluate(() =>
    navigator.mediaDevices.dispatchEvent(new Event("devicechange")),
  );
  await expect(page.getByRole("alert")).toContainText(
    "Audio equipment changed",
  );
  await expect(
    page.getByRole("button", { name: "Voice monitoring", exact: true }),
  ).toHaveAttribute("aria-pressed", "false");
  await expect
    .poll(() =>
      page.evaluate(
        () => (window as unknown as { stoppedSources: number }).stoppedSources,
      ),
    )
    .toBe(1);
  expect(
    await page.evaluate(() =>
      (window as unknown as { sources: AudioBufferSourceNode[] }).sources.every(
        (s) => s.context.state === "closed",
      ),
    ),
  ).toBe(true);
  expect(
    await page.evaluate(
      () => (window as unknown as { stoppedTracks: number }).stoppedTracks,
    ),
  ).toBe(1);
});

test("graded attempts with and without medhør keep the same accuracy and separate histories", async ({
  page,
}) => {
  test.setTimeout(40000);
  await fixedRoundOrder(page);
  await synthesizeMic(page);
  await observeAudio(page);
  await page.goto("./#indstillinger");
  await page.getByRole("checkbox", { name: "I’m wearing headphones" }).check();
  await page
    .getByRole("button", { name: "Voice monitoring", exact: true })
    .click();
  for (const enabled of [true, false]) {
    await page.getByRole("link", { name: "Exercises", exact: true }).click();
    await page.goto("./#oevelse/match");
    if (enabled)
      await expect(page.locator(".monitor-status")).toContainText("On");
    else await expect(page.locator(".monitor-status")).toHaveCount(0);
    await page
      .getByRole("button", { name: "Play reference", exact: true })
      .click();
    await page.getByRole("button", { name: "Sing now", exact: true }).click();
    await expect(page.locator(".result")).toBeVisible({ timeout: 10000 });
    expect(
      Number(await page.locator(".score-value strong").textContent()),
    ).toBeGreaterThanOrEqual(98);
    await page.getByRole("button", { name: "Exit exercise" }).click();
    await page.getByRole("link", { name: "Settings", exact: true }).click();
    if (enabled)
      await page
        .getByRole("button", { name: "Voice monitoring", exact: true })
        .click();
  }
  const attempts = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("klang.history.v1")!),
  );
  expect(attempts.map((a: { key: string }) => a.key)).toEqual([
    "v2:match:61/3:monitor",
    "v2:match:61/3",
  ]);
  expect(attempts.map((a: { monitoring: boolean }) => a.monitoring)).toEqual([
    true,
    false,
  ]);
  await page.getByRole("link", { name: "Progress", exact: true }).click();
  await expect(
    page.getByRole("combobox", { name: "Sequence" }).locator("option"),
  ).toHaveCount(2);
  await expect(page.locator("tbody tr")).toHaveCount(1);
});
