import { expect, test, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { sampleClockMic, type ClockMic } from "./helpers";

const loadScores = (page: Page) =>
  page.evaluate(() =>
    JSON.parse(localStorage.getItem("pitch-story.pyramids.v1") ?? "[]"),
  );
const shape = (page: Page) =>
  page.locator(".pyr-shape").getAttribute("aria-label");
const dimensions = (page: Page) =>
  page.evaluate(() => ({
    over: document.documentElement.scrollWidth > innerWidth,
    bottom:
      document.querySelector(".pyr-actions button")?.getBoundingClientRect()
        .bottom ?? 0,
  }));

test("the path offers both shortcuts, including a microphone-free offline preview", async ({
  page,
  context,
}) => {
  test.setTimeout(60000);
  await sampleClockMic(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("./");
  await expect(
    page.getByRole("button", { name: "Daily practice", exact: true }),
  ).toBeVisible();
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  await context.setOffline(true);
  await page.getByRole("link", { name: "Pyramids", exact: true }).click();
  await expect(page.getByLabel("Pattern", { exact: true })).toHaveValue(
    "major",
  );
  await expect(
    page.getByRole("button", { name: /^2 pyramids/ }),
  ).toHaveAttribute("aria-pressed", "true");
  for (const [width, height] of [
    [320, 568],
    [375, 667],
    [390, 844],
    [430, 932],
  ]) {
    await page.setViewportSize({ width, height });
    const { over, bottom } = await dimensions(page);
    expect(over).toBe(false);
    expect(bottom).toBeLessThanOrEqual(height);
  }
  await page.getByRole("button", { name: /12 pyramids/ }).click();
  await expect(page.locator(".pyr-keys")).toContainText("Turns at C4");
  await page.getByLabel("Pattern", { exact: true }).selectOption("mixed");
  await page.locator(".pyr-settings > summary").click();
  await page.getByLabel("Key changes").selectOption("mixed");
  const selected = await shape(page);
  await page.getByLabel("Tone guide", { exact: true }).selectOption("solo");
  await expect(page.locator(".pyr-shape")).toHaveAttribute(
    "aria-label",
    selected!,
  );
  await page.getByRole("button", { name: "Preview" }).click();
  await expect(page.locator(".pyr-cue")).toBeVisible({ timeout: 15000 });
  expect(await shape(page)).toBe(selected);
  expect(
    await page.evaluate(() => (window as unknown as ClockMic).micCalls),
  ).toBe(0);
  await page.getByRole("button", { name: "Pause" }).click();
  await page.getByRole("button", { name: "Resume" }).click();
  await expect(page.locator(".pyr-cue")).toBeVisible({ timeout: 10000 });
  await page.getByRole("button", { name: "Back to setup" }).click();
  expect(await loadScores(page)).toEqual([]);
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Pyramids", exact: true }),
  ).toBeVisible();
});

test("narrow training ranges keep every target comfortable and offer a way back", async ({
  page,
}) => {
  await page.addInitScript(
    () =>
      localStorage.getItem("klang.range.v1") ||
      localStorage.setItem(
        "klang.range.v1",
        JSON.stringify({ low: 55, high: 59 }),
      ),
  );
  await page.goto("./#pyramids");
  await expect(page.getByLabel("Pattern", { exact: true })).toHaveValue("half");
  await expect(page.locator(".pyr-keys")).toContainText("Stays on G3");
  expect(await shape(page)).toBe("G3, A♭3, A3, B♭3, B3, B3, B♭3, A3, A♭3, G3");
  await page.evaluate(() =>
    localStorage.setItem(
      "klang.range.v1",
      JSON.stringify({ low: 52, high: 53 }),
    ),
  );
  await page.reload();
  await expect(
    page.getByRole("link", { name: "Find your range" }),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Sing & score" })).toHaveCount(
    0,
  );
});

test("the audio clock isolates the ten holds, replays the voice and saves one local score", async ({
  page,
}) => {
  test.setTimeout(95000);
  await page.setViewportSize({ width: 390, height: 844 });
  await sampleClockMic(page, { level: 0 });
  await page.addInitScript(() => {
    localStorage.setItem(
      "klang.range.v1",
      JSON.stringify({ low: 43, high: 61 }),
    );
    localStorage.setItem(
      "klang.sync.v1",
      JSON.stringify({
        id: "headset",
        enabled: true,
        playbackMs: 60,
        captureOutputMs: 170,
        inputMs: 130,
        inputMeasured: true,
        savedAt: new Date().toISOString(),
      }),
    );
    // The test voice only sings on beats 1–3, on the same clock as the
    // real worklet. Intentionally omit the second appearance of the peak.
    window.AudioWorkletNode = class extends AudioWorkletNode {
      constructor(
        ctx: AudioContext,
        name: string,
        opts?: AudioWorkletNodeOptions,
      ) {
        super(ctx, name, opts);
        const voice = (window as unknown as ClockMic).testVoice;
        const windows = opts?.processorOptions?.windows;
        if (!voice || !windows) return;
        const notes = [43, 45, 47, 48, 50, 50, 48, 47, 45, 43];
        for (let i = 0; i < windows.length; i++) {
          const win = windows[i],
            start = win.startFrame / ctx.sampleRate;
          voice.oscillator.frequency.setValueAtTime(
            440 * 2 ** ((notes[i] - 69) / 12),
            start - 0.05,
          );
          voice.gain.gain.setValueAtTime(i === 5 ? 0 : 0.19, start);
          voice.gain.gain.setValueAtTime(0, start + win.duration);
        }
      }
    };
  });
  await page.goto("./#pyramids");
  await page.getByRole("button", { name: /^1 pyramid / }).click();
  await page.getByRole("button", { name: "Sing & score" }).click();
  await expect(page.getByText("On pitch", { exact: true })).toBeVisible({
    timeout: 24000,
  });
  await expect(page.getByRole("heading", { name: "By pyramid" })).toBeVisible({
    timeout: 65000,
  });
  const rows = await loadScores(page);
  expect(rows).toHaveLength(1);
  expect(rows[0].notes.map((n: { midi: number }) => n.midi)).toEqual([
    43, 45, 47, 48, 50, 50, 48, 47, 45, 43,
  ]);
  expect(rows[0].sync).toBe("headset");
  expect(rows[0].notes[4].score).toBeGreaterThanOrEqual(95);
  expect(rows[0].notes[5].score).toBe(0);
  expect(rows[0].score).toBeGreaterThanOrEqual(86);
  expect(rows[0].score).toBeLessThanOrEqual(90);
  expect(
    await page.evaluate(() => (window as unknown as ClockMic).stoppedTracks),
  ).toBe(1);
  await page.locator(".pyr-result-head").click();
  await expect(page.locator("tbody tr")).toHaveCount(10);
  await page.getByRole("button", { name: "Hear my voice" }).click();
  await page.getByRole("button", { name: "Stop", exact: true }).click();
  await page.getByRole("link", { name: "Progress", exact: true }).click();
  await page.reload();
  await page.locator(".pyr-result-head").click();
  await expect(page.getByText("Hear my voice")).toHaveCount(0);
  await page.getByRole("button", { name: "Practise this one" }).click();
  await expect(
    page.getByRole("button", { name: /^1 pyramid / }),
  ).toHaveAttribute("aria-pressed", "true");
  await page.goto("./#indstillinger");
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export history" }).click();
  const data = JSON.parse(
    await readFile(await (await download).path(), "utf8"),
  );
  expect(data.pyramids).toEqual(rows);
  await page
    .getByRole("button", { name: "Delete history", exact: true })
    .click();
  await page.getByRole("button", { name: "Yes, delete history" }).click();
  expect(await loadScores(page)).toEqual([]);
});

test("interruptions release the microphone, and no partial score is recorded", async ({
  page,
}) => {
  test.setTimeout(45000);
  await sampleClockMic(page);
  await page.goto("./#pyramids");
  await page.getByRole("button", { name: "Sing & score" }).click();
  await expect(page.locator(".pyr-cue")).toBeVisible({ timeout: 18000 });
  await page.getByRole("button", { name: "Pause" }).click();
  expect(
    await page.evaluate(() => (window as unknown as ClockMic).stoppedTracks),
  ).toBe(1);
  await page.getByRole("button", { name: "Resume" }).click();
  await expect(page.locator(".pyr-cue")).toBeVisible({ timeout: 15000 });
  await page.evaluate(() =>
    navigator.mediaDevices.dispatchEvent(new Event("devicechange")),
  );
  await expect(page.getByRole("alert")).toContainText(
    "Audio equipment changed",
  );
  expect(
    await page.evaluate(() => (window as unknown as ClockMic).stoppedTracks),
  ).toBe(2);
  expect(await loadScores(page)).toEqual([]);
});
