import { test, expect } from "@playwright/test";
import type { Page } from "@playwright/test";
import { fixedRoundOrder, synthesizeMic } from "./helpers";
import { EXERCISES, makeTargets, midiToHz } from "../src/core/exercises";

async function acousticLoopback(page: Page, delay = 0.35) {
  await page.addInitScript(
    ({ delay }) => {
      const state = window as unknown as {
        current: AudioContext;
        inputs: WeakMap<AudioContext, MediaStreamAudioDestinationNode>;
        requests: number;
        stopped: number;
      };
      state.inputs = new WeakMap();
      state.requests = 0;
      state.stopped = 0;
      const Original = window.AudioContext;
      window.AudioContext = class extends Original {
        constructor(options?: AudioContextOptions) {
          super(options);
          state.current = this;
        }
      };
      Object.defineProperty(navigator.mediaDevices, "getUserMedia", {
        value: async () => {
          state.requests++;
          const ctx = state.current,
            destination = ctx.createMediaStreamDestination();
          state.inputs.set(ctx, destination);
          destination.stream.getTracks().forEach((track) => {
            const stop = track.stop.bind(track);
            track.stop = () => {
              state.stopped++;
              stop();
            };
          });
          return destination.stream;
        },
      });
      const create = AudioContext.prototype.createBufferSource;
      AudioContext.prototype.createBufferSource = function () {
        const source = create.call(this),
          destination = state.inputs.get(this);
        if (destination) {
          const echo = this.createDelay(2);
          echo.delayTime.value = delay;
          source.connect(echo);
          echo.connect(destination);
        }
        return source;
      };
    },
    { delay },
  );
}

test("calibration previews both audio modes, measures real loopback, persists and invalidates on device changes", async ({
  page,
}) => {
  test.setTimeout(30000);
  await acousticLoopback(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("./#indstillinger");
  await page.getByRole("link", { name: "Calibrate headphones" }).click();
  await page.getByRole("slider", { name: "Listening delay" }).fill("280");
  // Observe the brief flash directly: polling can skip a whole 112 ms pulse.
  await page.locator(".sync-pulse").evaluate((el) => {
    new MutationObserver(() => {
      if (el.classList.contains("flash"))
        (el as HTMLElement).dataset.flashSeen = "yes";
    }).observe(el, { attributes: true, attributeFilter: ["class"] });
  });
  await page.getByRole("button", { name: "Start audio test" }).click();
  await expect(page.locator(".sync-pulse")).toHaveAttribute(
    "data-flash-seen",
    "yes",
    { timeout: 3000 },
  );
  expect(
    await page.evaluate(
      () => (window as unknown as { requests: number }).requests,
    ),
  ).toBe(0);
  await page.getByRole("button", { name: "Next step" }).click();
  await page.getByRole("slider", { name: "Singing delay" }).fill("160");
  await page.getByRole("button", { name: "Start audio test" }).click();
  await expect
    .poll(() =>
      page.evaluate(() => (window as unknown as { requests: number }).requests),
    )
    .toBe(1);
  await page.getByRole("button", { name: "Next step" }).click();
  await page
    .getByRole("button", { name: "Measure with five test sounds" })
    .click();
  await expect(page.locator(".sync-result")).toBeVisible({ timeout: 11000 });
  await page.screenshot({
    path: "test-results/sync-mobile.png",
    fullPage: true,
    animations: "disabled",
  });
  await page
    .getByRole("button", { name: "Save calibration", exact: true })
    .click();
  await expect(page.locator(".sync-summary")).toContainText(
    "Calibration active",
  );
  const saved = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("klang.sync.v1")!),
  );
  expect(saved.playbackMs).toBe(280);
  expect(saved.captureOutputMs).toBe(160);
  expect(saved.inputMs).toBeGreaterThanOrEqual(180);
  expect(saved.inputMs).toBeLessThan(230);
  expect(saved.inputMeasured).toBe(true);
  expect(
    await page.evaluate(() => localStorage.getItem("klang.history.v1")),
  ).toBeNull();
  await page.reload();
  await expect(page.locator(".sync-summary")).toContainText(
    "Calibration active",
  );
  await page.evaluate(() =>
    navigator.mediaDevices.dispatchEvent(new Event("devicechange")),
  );
  await expect(page.locator(".sync-summary")).toContainText("Calibration off");
  await page.getByRole("button", { name: "Use saved calibration" }).click();
  await expect(page.locator(".sync-summary")).toContainText(
    "Calibration active",
  );
  for (const width of [320, 390, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  }
});

test("a failed or cancelled microphone calibration cannot invent or save an input delay", async ({
  page,
}) => {
  test.setTimeout(25000);
  await synthesizeMic(page, 277.18);
  await page.goto("./#synk");
  await page.getByRole("button", { name: "Next step" }).click();
  await page.getByRole("button", { name: "Next step" }).click();
  await page
    .getByRole("button", { name: "Measure with five test sounds" })
    .click();
  await expect(page.getByRole("alert")).toContainText(
    "not hear the test sounds",
    {
      timeout: 11000,
    },
  );
  expect(
    await page.evaluate(() => localStorage.getItem("klang.sync.v1")),
  ).toBeNull();
  await expect(
    page.getByRole("button", { name: "Save audio sync only" }),
  ).toBeEnabled();
  await page
    .getByRole("button", { name: "Measure with five test sounds" })
    .click();
  await page.getByRole("button", { name: "Exit calibration" }).click();
  await expect
    .poll(() =>
      page.evaluate(
        () => (window as unknown as { stoppedTracks: number }).stoppedTracks,
      ),
    )
    .toBe(2);
  expect(
    await page.evaluate(() => localStorage.getItem("klang.sync.v1")),
  ).toBeNull();
});

async function delayedSinger(page: Page, enabled: boolean) {
  const targets = makeTargets(
    EXERCISES.find((e) => e.id === "guided-small")!,
    { low: 55, high: 67 },
  );
  await page.addInitScript(
    ({ enabled, notes }) => {
      localStorage.setItem(
        "klang.sync.v1",
        JSON.stringify({
          id: "test-headset",
          enabled,
          playbackMs: 280,
          captureOutputMs: 260,
          inputMs: 360,
          inputMeasured: true,
          savedAt: "2026-12-07T12:00:00Z",
        }),
      );
      const state = window as unknown as {
        latest: AudioContext;
        capture?: AudioContext;
        mic?: AudioContext;
        oscillator?: OscillatorNode;
        gain?: GainNode;
        note: number;
        scheduled: number[];
        clockOffset?: number;
        loops: boolean[];
      };
      state.note = 0;
      state.scheduled = [];
      state.loops = [];
      const Original = window.AudioContext;
      window.AudioContext = class extends Original {
        constructor(options?: AudioContextOptions) {
          super(options);
          state.latest = this;
        }
      };
      Object.defineProperty(navigator.mediaDevices, "getUserMedia", {
        value: async () => {
          state.capture = state.latest;
          state.note = 0;
          state.clockOffset = undefined;
          const ctx = new AudioContext(),
            oscillator = ctx.createOscillator(),
            gain = ctx.createGain(),
            dest = ctx.createMediaStreamDestination();
          state.mic = ctx;
          state.oscillator = oscillator;
          state.gain = gain;
          gain.gain.value = 0;
          oscillator.connect(gain);
          gain.connect(dest);
          await ctx.resume();
          oscillator.start();
          dest.stream.getTracks().forEach((track) => {
            const stop = track.stop.bind(track);
            track.stop = () => {
              stop();
              oscillator.stop();
              void ctx.close();
              state.capture = undefined;
            };
          });
          return dest.stream;
        },
      });
      const create = AudioContext.prototype.createBufferSource;
      AudioContext.prototype.createBufferSource = function () {
        const source = create.call(this),
          start = source.start.bind(source);
        source.start = (when = 0, offset = 0, duration?: number) => {
          start(when, offset, duration);
          if (source.context === state.capture && state.note < notes.length) {
            state.scheduled.push(when);
            state.loops.push(source.loop);
            // Anchor the independent microphone clock once. Recomputing for
            // each note can put note 2's gate before note 1's scheduled stop
            // because the two contexts expose different render quanta.
            state.clockOffset ??=
              state.mic!.currentTime - source.context.currentTime;
            const note = notes[state.note++],
              at = when + state.clockOffset + 0.62;
            state.oscillator!.frequency.setValueAtTime(note.hz, at);
            state.gain!.gain.setValueAtTime(0.2, at);
            // These notes form one continuous phrase. A stop at every note's
            // end can land one floating-point ULP after the next note's start
            // and mute that entire note. Gate only the end of the phrase;
            // frequency changes still follow the scheduled piano clock.
            if (state.note === notes.length)
              state.gain!.gain.setValueAtTime(0, at + note.duration);
          }
        };
        return source;
      };
    },
    {
      enabled,
      notes: targets.map((t) => ({
        hz: midiToHz(t.midi),
        duration: t.duration,
      })),
    },
  );
}

test("guided singing uses simultaneous piano and compensation recovers a delayed two-note performance", async ({
  browser,
}) => {
  test.setTimeout(65000);
  const scores: number[] = [];
  for (const enabled of [false, true]) {
    const context = await browser.newContext(),
      page = await context.newPage();
    await fixedRoundOrder(page);
    await delayedSinger(page, enabled);
    await page.goto(test.info().project.use.baseURL + "#oevelse/guided-small");
    await page
      .getByRole("button", { name: "Play reference", exact: true })
      .click();
    await expect(
      page.getByRole("button", { name: "Sing with the piano", exact: true }),
    ).toBeVisible({ timeout: 8000 });
    await expect(
      page.getByRole("button", { name: "Sing with the piano", exact: true }),
    ).toBeDisabled();
    await page
      .getByRole("checkbox", { name: "I’m wearing headphones" })
      .check();
    await page
      .getByRole("button", { name: "Sing with the piano", exact: true })
      .click();
    await expect(page.locator(".result")).toBeVisible({ timeout: 12000 });
    const attempt = await page.evaluate(
      () => JSON.parse(localStorage.getItem("klang.history.v1")!)[0],
    );
    scores.push(attempt.metrics.score);
    expect(attempt.exerciseId).toBe("guided-small");
    expect(attempt.key.includes(":sync-test-headset")).toBe(enabled);
    expect(
      await page.evaluate(
        () => (window as unknown as { scheduled: number[] }).scheduled.length,
      ),
    ).toBe(2);
    expect(
      await page.evaluate(
        () => (window as unknown as { loops: boolean[] }).loops,
      ),
    ).toEqual([true, true]);
    if (enabled) {
      expect(attempt.metrics.coverage).toBeGreaterThan(0.97);
      expect(attempt.metrics.accuracyCents).toBeLessThan(3);
      expect(attempt.evidence.take.notes).toHaveLength(2);
      for (const note of attempt.evidence.take.notes)
        expect(note.metrics.coverage).toBeGreaterThan(0.95);
    }
    await context.close();
  }
  expect(scores[1]).toBeGreaterThanOrEqual(94);
  expect(scores[1] - scores[0]).toBeGreaterThan(15);
});

test("reference visual arrival uses the playback calibration instead of the scheduling clock", async ({
  page,
}) => {
  await page.addInitScript(() => {
    localStorage.setItem(
      "klang.sync.v1",
      JSON.stringify({
        id: "output",
        enabled: true,
        playbackMs: 400,
        captureOutputMs: 0,
        inputMs: 0,
        inputMeasured: false,
        savedAt: "2026-12-07T12:00:00Z",
      }),
    );
    const state = window as unknown as {
      source: AudioBufferSourceNode;
      start: number;
      arrival?: number;
    };
    const create = AudioContext.prototype.createBufferSource;
    AudioContext.prototype.createBufferSource = function () {
      const source = create.call(this),
        start = source.start.bind(source);
      source.start = (when = 0) => {
        state.source = source;
        state.start = when;
        start(when);
      };
      return source;
    };
  });
  await page.goto("./#oevelse/match");
  await page.locator(".pitch-lane").evaluate((el) => {
    const state = window as unknown as {
      source: AudioBufferSourceNode;
      start: number;
      arrival?: number;
    };
    new MutationObserver(() => {
      const note = el.querySelector(".lane-note rect"),
        line = el.querySelector(".hit-line");
      if (
        state.source &&
        state.arrival === undefined &&
        Number(note?.getAttribute("x")) <= Number(line?.getAttribute("x1"))
      )
        state.arrival = state.source.context.currentTime - state.start;
    }).observe(el, { attributes: true, subtree: true });
  });
  await page
    .getByRole("button", { name: "Play reference", exact: true })
    .click();
  await expect
    .poll(() =>
      page.evaluate(() => (window as unknown as { arrival?: number }).arrival),
    )
    .toBeGreaterThanOrEqual(0.39);
  expect(
    await page.evaluate(
      () => (window as unknown as { arrival: number }).arrival,
    ),
  ).toBeLessThan(0.47);
  await page.evaluate(() =>
    navigator.mediaDevices.dispatchEvent(new Event("devicechange")),
  );
  await expect(page.getByRole("alert")).toContainText("changed");
  expect(
    await page.evaluate(
      () => JSON.parse(localStorage.getItem("klang.sync.v1")!).enabled,
    ),
  ).toBe(false);
});
