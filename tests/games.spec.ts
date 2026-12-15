import { sampleClockMic } from "./helpers";
import { test, expect, type Page } from "@playwright/test";
import {
  makeStepPlan,
  localDay,
  type SessionPlan,
  type SessionTask,
} from "../src/core/plans";
import { SKILL_STEPS, stepById } from "../src/core/curriculum";
import { passedThrough, range, seeded } from "../src/core/learning.test-helper";

const screens = process.env.KLANG_SCREENSHOTS || "test-results/screens";
function planFor(steps: string[]): SessionPlan {
  const base = makeStepPlan(stepById(steps[0])!, range, [], "path", seeded());
  return {
    ...base,
    kind: "daily",
    day: localDay(),
    minutes: 5,
    headphones: true,
    focusStep: "complete",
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
  supportSound?: "sine",
) {
  await sampleClockMic(page, { level: 0 });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(
    ({ plan, history, batches }) => {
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
          const { oscillator: osc, gain } = state.testVoice;
          const batch = state.gameBatches++;
          const tasks = batches[Math.min(batch, batches.length - 1)];
          windows.forEach((w: any, i: number) => {
            const task = tasks[i];
            const base = w.startFrame / context.sampleRate;
            const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);
            for (const [j, n] of task.targets.entries()) {
              gain.gain.setValueAtTime(0.18, base + n.start - 0.025);
              osc.frequency.setValueAtTime(hz(n.midi), base + n.start - 0.025);
              const next = task.targets[j + 1];
              if (!next || next.start > n.start + n.duration + 0.01)
                gain.gain.setValueAtTime(
                  0,
                  base + n.start + n.duration + 0.005,
                );
            }
            gain.gain.setValueAtTime(0, base + w.duration + 0.03);
          });
        }
      };
    },
    { plan, history: passedThrough(5), batches },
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
  if (supportSound)
    await page
      .getByRole("combobox", { name: "Support sound" })
      .selectOption(supportSound);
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
  ["harmony", 1],
  ["ground", 1],
  ["harmony", 3],
] as const) {
  test(`${format} level ${tier}: its own mobile game, real microphone scoring and saved path evidence`, async ({
    page,
  }) => {
    test.setTimeout(50000);
    const plan = planFor([`${format}-${tier}`]);
    const sound = format === "ground" ? "sine" : undefined;
    await setup(page, plan, [plan.tasks], sound);

    await expect(
      page.locator(`.phase-singing [data-game=${format}]`),
    ).toBeVisible({ timeout: 22000 });
    const live = tier === 1 && ["ground", "harmony"].includes(format);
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
      path: `${screens}/game-${format}-${tier}.png`,
      animations: "disabled",
    });
    for (const [width, height] of [
      [844, 390],
      [320, 568],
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
      if (format === "harmony") {
        const covered = await page.locator(".chord-name").evaluateAll((els) =>
          els.some((el) => {
            const rect = el.getBoundingClientRect();
            return (
              document.elementFromPoint(
                rect.x + rect.width / 2,
                rect.y + rect.height / 2,
              ) !== el
            );
          }),
        );
        await expect(page.locator(".chord-name")).toHaveCount(2);
        expect(covered, `chord labels at ${width}px`).toBe(false);
      }
      if (format === "missing") {
        const lefts = await page
          .locator(".puzzle-piece")
          .evaluateAll((els) => els.map((el) => el.getBoundingClientRect().x));
        expect(lefts).toHaveLength(5);
        expect(lefts).toEqual([...lefts].sort((a, b) => a - b));
      }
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
    expect(result.evidence.sound).toBe(sound ?? "piano");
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
    expect(await page.evaluate(() => (window as any).stoppedTracks)).toBe(1);
  });
}

test("a mixed game playlist continues automatically, pauses safely and resumes offline without duplicate credit", async ({
  page,
  context,
}) => {
  test.setTimeout(60000);
  const plan = planFor(["missing-1", "ground-1"]);
  await setup(page, plan, [plan.tasks, plan.tasks.slice(1)]);
  await saved(page, plan.id);
  await expect(page.locator("[data-game=ground]")).toBeVisible({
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
  for (const game of new Set(
    SKILL_STEPS.flatMap((step) => step.format ?? []),
  )) {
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
