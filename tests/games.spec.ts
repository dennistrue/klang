import { test, expect, type Page } from "@playwright/test";
import {
  makeStepPlan,
  localDay,
  type SessionPlan,
  type SessionTask,
} from "../src/core/plans";
import { stepById } from "../src/core/curriculum";
import { passedThrough, range, seeded } from "../src/core/learning.test-helper";
import { GAME_IDS } from "../src/core/games";

const screens = process.env.KLANG_SCREENSHOTS || "test-results/screens";
function planFor(steps: string[]): SessionPlan {
  const base = makeStepPlan(stepById(steps[0])!, range, [], "path", seeded());
  return {
    ...base,
    kind: "daily",
    day: localDay(),
    minutes: 5,
    headphones: true,
    tasks: steps.map((step, i) => ({
      ...makeStepPlan(stepById(step)!, range, [], "path", seeded(123 + i))
        .tasks[0],
      id: `${base.id}:${i}`,
      restAfter: 2,
    })),
  };
}
async function setup(
  page: Page,
  plan: SessionPlan,
  batches: SessionTask[][] = [plan.tasks],
  firstOffset = 0,
) {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(
    ({ plan, history, batches, firstOffset }) => {
      if (!sessionStorage.getItem("game-test-seeded")) {
        localStorage.setItem("klang.history.v1", JSON.stringify(history));
        localStorage.setItem(
          "pitch-story.practice-preferences.v1",
          JSON.stringify({ minutes: 5, noHeadphones: false }),
        );
        localStorage.setItem(
          "pitch-story.daily.v4.55-67.true.5",
          JSON.stringify(plan),
        );
        sessionStorage.setItem("game-test-seeded", "true");
      }
      const state = window as any;
      state.gameBatches = 0;
      state.micStops = 0;
      let input: AudioContext, osc: OscillatorNode, gain: GainNode;
      Object.defineProperty(navigator.mediaDevices, "getUserMedia", {
        configurable: true,
        value: async () => {
          input = new AudioContext();
          osc = input.createOscillator();
          gain = input.createGain();
          gain.gain.value = 0;
          const output = input.createMediaStreamDestination();
          osc.connect(gain);
          gain.connect(output);
          await input.resume();
          osc.start();
          output.stream.getTracks().forEach((track) => {
            const stop = track.stop.bind(track);
            track.stop = () => {
              state.micStops++;
              stop();
              osc.stop();
              void input.close();
            };
          });
          return output.stream;
        },
      });
      const Native = window.AudioWorkletNode;
      window.AudioWorkletNode = class extends Native {
        constructor(
          context: BaseAudioContext,
          name: string,
          options?: AudioWorkletNodeOptions,
        ) {
          super(context, name, options);
          const windows = options?.processorOptions.windows;
          if (!windows) return;
          const batch = state.gameBatches++;
          const tasks = batches[Math.min(batch, batches.length - 1)];
          windows.forEach((w: any, i: number) => {
            const task = tasks[i];
            const base =
              input.currentTime +
              w.startFrame / context.sampleRate -
              context.currentTime;
            const hz = (midi: number) =>
              440 *
              2 ** ((midi + (batch === 0 ? firstOffset / 100 : 0) - 69) / 12);
            if (task.game?.format === "glide") {
              gain.gain.setValueAtTime(0.18, base - 0.025);
              osc.frequency.setValueAtTime(
                hz(task.targets[0].midi),
                base - 0.025,
              );
              osc.frequency.setValueAtTime(
                hz(task.targets[0].midi),
                base + 0.775,
              );
              osc.frequency.exponentialRampToValueAtTime(
                hz(task.targets[1].midi),
                base + 2.975,
              );
            } else {
              for (const [j, n] of task.targets.entries()) {
                gain.gain.setValueAtTime(0.18, base + n.start - 0.025);
                osc.frequency.setValueAtTime(
                  hz(n.midi),
                  base + n.start - 0.025,
                );
                const next = task.targets[j + 1];
                if (!next || next.start > n.start + n.duration + 0.01)
                  gain.gain.setValueAtTime(
                    0,
                    base + n.start + n.duration + 0.005,
                  );
              }
            }
            gain.gain.setValueAtTime(0, base + w.duration + 0.03);
          });
        }
      };
    },
    { plan, history: passedThrough(5), batches, firstOffset },
  );
  await page.goto("./#dagens");
  // Use the ordinary card/setup entry; no production demo or test route.
  await page.goto("./");
  await page
    .getByRole("button", { name: "Daily practice", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Start practice", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Start session", exact: true })
    .click();
}
async function saved(page: Page, id: string, count = 1) {
  const read = () =>
    page.evaluate(
      (id) =>
        JSON.parse(localStorage.getItem("klang.history.v1") || "[]").filter(
          (a: any) => a.practice?.curriculum?.session === id,
        ),
      id,
    );
  await expect
    .poll(async () => (await read()).length, { timeout: 35000 })
    .toBe(count);
  return read();
}

for (const [format, tier] of [
  ["missing", 3],
  ["transpose", 2],
  ["glide", 1],
  ["ground", 1],
  ["harmony", 3],
  ["memory", 3],
] as const) {
  test(`${format}: its own mobile game, real microphone scoring and saved path evidence`, async ({
    page,
  }) => {
    test.setTimeout(50000);
    const plan = planFor([`${format}-${tier}`]);
    await setup(page, plan);
    if (format === "memory" || format === "glide") {
      await expect(
        page.locator('.game-timing[data-phase="prepare"]'),
      ).toBeVisible({ timeout: 18000 });
      await expect(page.locator(".timing-clock b")).toHaveText(/^[1-6]$/);
      await page.screenshot({
        path: `${screens}/timing-${format}-countdown.png`,
        animations: "disabled",
      });
    }
    await expect(
      page.locator(`.phase-singing [data-game=${format}]`),
    ).toBeVisible({ timeout: 22000 });
    const live = tier === 1 && ["glide", "ground", "harmony"].includes(format);
    if (format === "memory" || format === "glide") {
      await expect(
        page.locator('.game-timing[data-phase="singing"]'),
      ).toBeVisible();
      await expect(page.locator(".timing-clock b")).toHaveText("GO");
    }
    await expect(page.locator(".game-playfield")).toHaveAttribute(
      "data-feedback",
      live ? "live" : "hidden",
    );
    await expect(page.locator(".pitch-lane")).toHaveCount(0);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    const pause = await page
      .getByRole("button", { name: "Pause", exact: true })
      .boundingBox();
    expect(pause!.y + pause!.height).toBeLessThanOrEqual(844);
    await page.screenshot({
      path: `${screens}/game-${format}.png`,
      animations: "disabled",
    });
    for (const [width, height] of [
      [320, 740],
      [768, 844],
      [1440, 900],
    ]) {
      await page.setViewportSize({ width, height });
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      const button = await page
        .getByRole("button", { name: "Pause", exact: true })
        .boundingBox();
      expect(
        button!.y + button!.height,
        `${format} at ${width}`,
      ).toBeLessThanOrEqual(height);
    }
    await page.setViewportSize({ width: 390, height: 844 });
    const [result] = await saved(page, plan.id);
    expect(result.game.format).toBe(format);
    expect(result.evidence.version).toBe(1);
    expect(result.evidence.targets).toEqual(plan.tasks[0].targets);
    expect(result.evidence.challenge).toEqual(plan.tasks[0].game);
    expect(result.evidence.schedule.reference).toEqual(
      plan.tasks[0].game!.reference,
    );
    expect(result.evidence.take.notes).toHaveLength(
      plan.tasks[0].targets.length,
    );
    expect(result.metrics.score).toBeGreaterThanOrEqual(90);
    expect(result.metrics.coverage).toBeGreaterThanOrEqual(0.9);
    expect(result.game.noteCoverage.every((n: number) => n >= 0.9)).toBe(true);
    expect(result.practice.curriculum.step).toBe(`${format}-${tier}`);
    await expect(
      page.getByRole("heading", { name: "Nicely sung." }),
    ).toBeVisible({ timeout: 10000 });
    expect(await page.evaluate(() => (window as any).micStops)).toBe(1);
  });
}

test("Detective records a first take, withholds results, plays it back and saves only the judged correction", async ({
  page,
}) => {
  test.setTimeout(60000);
  const plan = planFor(["detective-1"]);
  await setup(page, plan, [plan.tasks, plan.tasks], 100);
  await expect(page.locator('.game-timing[data-phase="prepare"]')).toBeVisible({
    timeout: 15000,
  });
  await expect(page.locator(".timing-clock b")).toHaveText(/^[12]$/);
  await page.screenshot({
    path: `${screens}/timing-detective-countdown.png`,
    animations: "disabled",
  });
  await expect(
    page.locator('.game-timing[data-phase="singing"]'),
  ).toBeVisible();
  await expect(page.locator(".timing-clock b")).toHaveText("GO");
  await page.screenshot({
    path: `${screens}/timing-detective-sing.png`,
    animations: "disabled",
  });
  await expect(
    page.getByRole("heading", { name: "What did you hear?" }),
  ).toBeVisible({ timeout: 22000 });
  await expect(
    page.locator(".session-score, .game-round-result, .game-measurements"),
  ).toHaveCount(0);
  expect(
    await page.evaluate(
      (id) =>
        JSON.parse(localStorage.getItem("klang.history.v1")!).filter(
          (a: any) => a.practice?.curriculum?.session === id,
        ).length,
      plan.id,
    ),
  ).toBe(0);
  await page.screenshot({
    path: `${screens}/game-detective.png`,
    animations: "disabled",
  });
  await page.getByRole("button", { name: /Your take/ }).click();
  await expect(page.getByRole("button", { name: /Your take/ })).toBeDisabled();
  await expect(page.getByRole("button", { name: /Your take/ })).toBeEnabled({
    timeout: 7000,
  });
  await expect(page.getByRole("alert")).toHaveCount(0);
  await page.getByRole("button", { name: "Too high", exact: true }).click();
  await page.getByRole("button", { name: /Sing my correction/ }).click();
  await expect(page.locator('.game-timing[data-phase="prepare"]')).toBeVisible({
    timeout: 15000,
  });
  await expect(
    page.locator('.game-timing[data-phase="singing"]'),
  ).toBeVisible();
  const [result] = await saved(page, plan.id);
  expect(result.metrics.score).toBeGreaterThanOrEqual(95);
  expect(result.game.judgmentAccuracy).toBe(100);
  expect(result.game.firstScore).toBeLessThan(80);
  expect(result.game.correctionGain).toBeGreaterThan(20);
  expect(result.game.measurementVersion).toBe(2);
  expect(result.evidence.firstTake.metrics.score).toBe(result.game.firstScore);
  expect(result.evidence.take.metrics.score).toBe(result.game.correctedScore);
  expect(result.evidence.firstTake.notes[0].absoluteCents).toBeGreaterThan(80);
  expect(result.evidence.take.notes[0].absoluteCents).toBeLessThan(10);
  expect(result.evidence.firstAudio.monitorLevel).toBe(0);
  await expect(page.getByRole("heading", { name: "Nicely sung." })).toBeVisible(
    { timeout: 10000 },
  );
  expect(await page.evaluate(() => (window as any).gameBatches)).toBe(2);
});

test("a mixed game playlist continues automatically, pauses safely and resumes offline without duplicate credit", async ({
  page,
  context,
}) => {
  test.setTimeout(60000);
  const plan = planFor(["memory-1", "transpose-1"]);
  await setup(page, plan, [plan.tasks, plan.tasks.slice(1)]);
  await saved(page, plan.id);
  await expect(page.locator("[data-game=transpose]")).toBeVisible({
    timeout: 8000,
  });
  await page.getByRole("button", { name: "Pause", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Resume session", exact: true }),
  ).toBeVisible();
  await page.evaluate(() => navigator.serviceWorker.ready);
  await context.setOffline(true);
  // Keep the live page: resume uses only cached samples and the existing plan.
  await page
    .getByRole("button", { name: "Resume session", exact: true })
    .click();
  const results = await saved(page, plan.id, 2);
  expect(
    new Set(results.map((a: any) => a.practice.curriculum.task)).size,
  ).toBe(2);
  expect(results.every((a: any) => a.metrics.score >= 90)).toBe(true);
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Nicely sung." }),
  ).toBeVisible();
  expect((await saved(page, plan.id, 2)).length).toBe(2);
});

test("all game families have Imagegen path art and headphone-free daily plans exclude backing games", async ({
  page,
}) => {
  await page.addInitScript(
    (h) => localStorage.setItem("klang.history.v1", JSON.stringify(h)),
    passedThrough(5),
  );
  await page.goto("./");
  for (const game of GAME_IDS) {
    const art = page.locator(`#trin-${game}-1 .game-art`);
    await expect(art).toHaveCount(1);
    expect(
      await art.evaluate((e) => getComputedStyle(e).backgroundImage),
    ).toContain("pitch-story-games.webp");
  }
  await page
    .getByRole("button", { name: "Daily practice", exact: true })
    .click();
  await page.getByRole("checkbox", { name: /No headphones/ }).check();
  const plan = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("pitch-story.daily.v4.55-67.false.10")!),
  );
  expect(
    plan.tasks.every(
      (t: SessionTask) =>
        !["ground", "harmony"].includes(t.game?.format || "") &&
        !t.step.startsWith("support-"),
    ),
  ).toBe(true);
});
