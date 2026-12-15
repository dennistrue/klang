import { test, expect } from "@playwright/test";
import { fixedRoundOrder, synthesizeMic, sampleClockMic } from "./helpers";
import { PitchDetector } from "pitchy";

test("sample-clock capture survives a late UI stall and replays the actual voice locally", async ({
  page,
  context,
}) => {
  test.setTimeout(45000);
  await fixedRoundOrder(page);
  await sampleClockMic(page, { hz: 277.18263, level: 0.2, rightOnly: true });
  await page.addInitScript(() => {
    const state = window as unknown as {
      modes: string[];
      buffers: AudioBufferSourceNode[];
    };
    state.modes = [];
    state.buffers = [];
    Object.defineProperty(navigator, "audioSession", {
      value: {
        set type(value: string) {
          state.modes.push(value);
        },
      },
    });
    const original = AudioContext.prototype.createBufferSource;
    AudioContext.prototype.createBufferSource = function () {
      const source = original.call(this);
      state.buffers.push(source);
      return source;
    };
  });
  await page.goto("./#oevelse/hold");
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await context.setOffline(true);
  await page.reload();
  await page
    .getByRole("button", { name: "Play reference", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Sing now", exact: true }),
  ).toBeVisible({ timeout: 8000 });
  await page.getByRole("button", { name: "Sing now", exact: true }).click();
  await expect(page.locator(".singing-stage")).toBeVisible({ timeout: 6000 });
  await page.evaluate(
    () =>
      new Promise<void>((resolve) =>
        setTimeout(() => {
          const until = performance.now() + 650;
          while (performance.now() < until) {}
          resolve();
        }, 3300),
      ),
  );
  await expect(page.locator(".result")).toBeVisible({ timeout: 7000 });
  const attempt = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("klang.history.v1")!).at(-1),
  );
  expect(attempt.metrics.coverage).toBe(1);
  expect(attempt.metrics.score).toBeGreaterThanOrEqual(98);
  expect(attempt.metrics.accuracyCents).toBeLessThan(1);
  expect(attempt.version).toBe(2);
  const playerBox = await page.locator(".recording-player").boundingBox();
  const footerBox = await page.locator(".lesson-footer").boundingBox();
  expect(playerBox!.y + playerBox!.height).toBeLessThanOrEqual(footerBox!.y);
  await page
    .getByRole("button", { name: "Hear your singing", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Stop your recording", exact: true }),
  ).toBeVisible();
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          (window as unknown as { buffers: AudioBufferSourceNode[] }).buffers
            .length,
      ),
    )
    .toBe(2);
  const replay = await page.evaluate(() => {
    const state = window as unknown as {
      buffers: AudioBufferSourceNode[];
      modes: string[];
      stoppedTracks: number;
    };
    const buffer = state.buffers.at(-1)!.buffer!;
    return {
      duration: buffer.duration,
      samples: Array.from(
        buffer
          .getChannelData(0)
          .slice(buffer.sampleRate, buffer.sampleRate + 4096),
      ),
      rate: buffer.sampleRate,
      modes: state.modes,
      stopped: state.stoppedTracks,
    };
  });
  expect(replay.duration).toBe(5);
  expect(replay.stopped).toBe(1);
  expect(replay.modes).toContain("play-and-record");
  expect(replay.modes.at(-1)).toBe("playback");
  const [hz, clarity] = PitchDetector.forFloat32Array(4096).findPitch(
    Float32Array.from(replay.samples),
    replay.rate,
  );
  expect(clarity).toBeGreaterThan(0.99);
  expect(Math.abs(1200 * Math.log2(hz / 277.18263))).toBeLessThan(3);
  await page
    .getByRole("button", { name: "Stop your recording", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Hear your singing", exact: true }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => JSON.parse(localStorage.getItem("klang.history.v1")!).length,
    ),
  ).toBe(1);
  await page.getByRole("button", { name: "Try again", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Hear your singing", exact: true }),
  ).toHaveCount(0);
  const keys = await page.evaluate(() => Object.keys(localStorage));
  expect(keys.sort()).toEqual(["klang.history.v1", "klang.practice-mode.v1"]);
});

test("the same lane carries reference, lead-in and singing toward a fixed hit line", async ({
  page,
}) => {
  test.setTimeout(25000);
  await fixedRoundOrder(page);
  await synthesizeMic(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("./#oevelse/three");
  await page.locator(".pitch-lane").evaluate((el) => {
    (window as unknown as { lane: Element }).lane = el;
  });
  await page.evaluate(() => document.fonts.ready);
  const initialHit = await page.locator(".hit-line").getAttribute("x1");
  const initialTop = (await page.locator(".pitch-lane").boundingBox())!.y;
  await page.screenshot({
    path: "test-results/blue-lane-mobile.png",
    fullPage: true,
    animations: "disabled",
  });
  await page
    .getByRole("button", { name: "Play reference", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Sing now", exact: true }),
  ).toBeVisible({ timeout: 7000 });
  await page.getByRole("button", { name: "Sing now", exact: true }).click();
  await expect(page.locator(".countdown")).toBeVisible();
  const startX = Number(
    await page.locator(".lane-note rect").first().getAttribute("x"),
  );
  await expect
    .poll(async () =>
      Number(await page.locator(".lane-note rect").first().getAttribute("x")),
    )
    .toBeLessThan(startX - 60);
  await expect(page.locator(".hit-line")).toHaveAttribute("x1", initialHit!);
  expect((await page.locator(".pitch-lane").boundingBox())!.y).toBeCloseTo(
    initialTop,
    0,
  );
  expect(
    await page
      .locator(".pitch-lane")
      .evaluate((el) => el === (window as unknown as { lane: Element }).lane),
  ).toBe(true);
  await expect(page.locator(".singing-stage")).toBeVisible({ timeout: 5000 });
  expect(
    await page
      .locator(".pitch-lane")
      .evaluate((el) => el === (window as unknown as { lane: Element }).lane),
  ).toBe(true);
  expect((await page.locator(".pitch-lane").boundingBox())!.y).toBeCloseTo(
    initialTop,
    0,
  );
  await page.getByRole("button", { name: "Stop attempt" }).click();
  expect(
    await page.evaluate(() => localStorage.getItem("klang.history.v1")),
  ).toBeNull();
});

test("playback volume is adjustable and persists, with an audible sample test", async ({
  page,
}) => {
  await page.goto("./#indstillinger");
  await page.getByRole("slider", { name: "Playback volume" }).fill("60");
  await page.reload();
  await expect(
    page.getByRole("slider", { name: "Playback volume" }),
  ).toHaveValue("60");
  await page.getByRole("button", { name: "Test piano sound" }).click();
  await expect(
    page.getByRole("button", { name: "Stop audio test" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Test piano sound" }),
  ).toBeVisible({ timeout: 6000 });
  await page.setViewportSize({ width: 320, height: 740 });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});
