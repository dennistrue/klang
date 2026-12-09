import { test, expect } from "@playwright/test";
import type { Page } from "@playwright/test";
import { fixedRoundOrder, synthesizeMic } from "./helpers";
import { midiToHz } from "../src/core/exercises";
import type { Attempt } from "../src/core/storage";

test.beforeEach(async ({ page }) => fixedRoundOrder(page));
const history = (page: Page) =>
  page.evaluate(
    () =>
      JSON.parse(localStorage.getItem("klang.history.v1") || "[]") as Attempt[],
  );
const savedRange = (page: Page) =>
  page.evaluate(() => localStorage.getItem("klang.range.v1"));
async function assertFits(page: Page) {
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
}
async function measureComfort(page: Page, name: string) {
  await page.getByRole("button", { name, exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Did that feel and sound comfortable?" }),
  ).toBeVisible({ timeout: 11000 });
  await page
    .getByRole("button", { name: "Yes, comfortable", exact: true })
    .click();
}

test("a five-sequence round works offline, stores distinct histories and starts a fresh round", async ({
  page,
  context,
}) => {
  test.setTimeout(90000);
  await page.setViewportSize({ width: 390, height: 844 });
  await synthesizeMic(page, [61, 56, 58, 63, 65].map(midiToHz));
  await page.goto("./#oevelse/match");
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await context.setOffline(true);
  await page.reload();
  const scores: number[] = [];
  for (let i = 0; i < 5; i++) {
    await expect(page.locator(".lesson-meta")).toContainText(
      `Sequence ${i + 1} of 5`,
    );
    await page
      .getByRole("button", { name: "Play reference", exact: true })
      .click();
    await expect(
      page.getByRole("heading", { name: "Now it’s your turn" }),
    ).toBeVisible({ timeout: 7000 });
    await page.getByRole("button", { name: "Sing now", exact: true }).click();
    await expect(page.locator(".result")).toBeVisible({ timeout: 10000 });
    const score = Number(
      await page.locator(".score-value strong").textContent(),
    );
    expect(score).toBeGreaterThanOrEqual(95);
    scores.push(score);
    await expect(
      page.getByRole("button", { name: "Next exercise type" }),
    ).toHaveCount(0);
    await page
      .getByRole("button", {
        name: i === 4 ? "See round result" : "Next sequence",
        exact: true,
      })
      .click();
  }
  await expect(
    page.getByRole("heading", { name: "Round complete!" }),
  ).toBeVisible();
  await expect(page.locator(".round-results > div")).toHaveCount(5);
  await expect(page.locator(".score-value strong")).toHaveText(
    String(Math.round(scores.reduce((a, b) => a + b) / 5)),
  );
  const attempts = await history(page);
  expect(attempts).toHaveLength(5);
  expect(new Set(attempts.map((a) => a.key)).size).toBe(5);
  expect(attempts.map((a) => a.metrics.score)).toEqual(scores);
  const lastResult = await page
    .locator(".round-results > div")
    .last()
    .boundingBox();
  const footer = await page.locator(".lesson-footer").boundingBox();
  expect(lastResult!.y + lastResult!.height).toBeLessThanOrEqual(footer!.y);
  await page.screenshot({
    path: "test-results/round-mobile.png",
    fullPage: true,
    animations: "disabled",
  });
  for (const width of [320, 390, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    await assertFits(page);
  }
  await page.getByRole("button", { name: "New round", exact: true }).click();
  await expect(page.locator(".lesson-meta")).toContainText("Sequence 1 of 5");
  expect(await history(page)).toHaveLength(5);
  await page.getByRole("button", { name: "Exit exercise" }).click();
  await page.goto("./#udvikling");
  await expect(
    page.getByRole("combobox", { name: "Sequence" }).locator("option"),
  ).toHaveCount(5);
  await expect(page.locator("tbody tr")).toHaveCount(1);
});

test("guided comfort test measures real microphone pitches offline and applies an inset range only after confirmation", async ({
  page,
  context,
}) => {
  test.setTimeout(75000);
  await page.setViewportSize({ width: 390, height: 844 });
  await synthesizeMic(page, [60.2, 57.7, 55.2, 62.8, 65.4].map(midiToHz));
  await page.goto("./#indstillinger");
  await page.getByRole("button", { name: /Middle G3–G4/ }).click();
  const previous = await savedRange(page);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await context.setOffline(true);
  await page.reload();
  await page.getByRole("link", { name: /Find your vocal range/ }).click();
  await page.screenshot({
    path: "test-results/range-start-mobile.png",
    fullPage: true,
  });
  await measureComfort(page, "Find my starting note");
  await measureComfort(page, "Try a little lower");
  await measureComfort(page, "Try a little lower");
  await page
    .getByRole("button", { name: "That’s my low limit", exact: true })
    .click();
  await measureComfort(page, "Try a little higher");
  await measureComfort(page, "Try a little higher");
  await page
    .getByRole("button", { name: "That’s my high limit", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Room to sing comfortably" }),
  ).toBeVisible();
  await expect(page.locator(".range-result strong")).toHaveText(["G3", "F4"]);
  expect(await savedRange(page)).toBe(previous);
  expect(await history(page)).toEqual([]);
  await expect(page.locator(".comfort-training strong")).toHaveText("A3–E4");
  await page.screenshot({
    path: "test-results/range-result-mobile.png",
    fullPage: true,
  });
  for (const width of [320, 390, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    await assertFits(page);
  }
  await page.getByRole("button", { name: "Use training range" }).click();
  await expect(page.getByRole("heading", { name: "Settings" })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("combobox", { name: "Lowest note" })).toHaveValue(
    "57",
  );
  await expect(
    page.getByRole("combobox", { name: "Highest note" }),
  ).toHaveValue("64");
  const saved = JSON.parse((await savedRange(page))!);
  expect(saved.profile.comfortable.low).toBeCloseTo(55.2, 1);
  expect(saved.profile.comfortable.high).toBeCloseTo(65.4, 1);
  expect(saved.profile.changes).toHaveLength(1);
  expect(await history(page)).toEqual([]);
});

test("a narrow comfortable range is accepted and daily practice stays inside it", async ({
  page,
}) => {
  test.setTimeout(45000);
  await synthesizeMic(page, [60.2, 59.4, 61.5].map(midiToHz));
  await page.goto("./#registertest");
  await measureComfort(page, "Find my starting note");
  await measureComfort(page, "Try a little lower");
  await page
    .getByRole("button", { name: "That’s my low limit", exact: true })
    .click();
  await measureComfort(page, "Try a little higher");
  await page
    .getByRole("button", { name: "That’s my high limit", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Use training range" }),
  ).toBeEnabled();
  await page.getByRole("button", { name: "Use training range" }).click();
  const range = JSON.parse((await savedRange(page))!);
  expect([range.low, range.high]).toEqual([60, 61]);
  await page.goto("./");
  await page
    .getByRole("button", { name: "Daily practice", exact: true })
    .click();
  await page.getByRole("checkbox", { name: /No headphones/ }).check();
  const plan = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("pitch-story.daily.v4.60-61.false.10")!),
  );
  expect(plan.tasks.length).toBeGreaterThan(0);
  expect(
    plan.tasks.every((t: any) =>
      t.targets.every((n: any) => n.midi >= 60 && n.midi <= 61),
    ),
  ).toBe(true);
  await page.goto("./#pas/free/melody");
  await expect(
    page.getByRole("heading", { name: "This lesson needs more room" }),
  ).toBeVisible();
});

test("rejecting an uncomfortable candidate keeps the last confirmed limit", async ({
  page,
}) => {
  test.setTimeout(40000);
  await synthesizeMic(page, [60.2, 58.2, 62.2].map(midiToHz));
  await page.goto("./#registertest");
  await measureComfort(page, "Find my starting note");
  await page
    .getByRole("button", { name: "Try a little lower", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Did that feel and sound comfortable?" }),
  ).toBeVisible({ timeout: 11000 });
  await page
    .getByRole("button", { name: "Not comfortable — keep my limit" })
    .click();
  await measureComfort(page, "Try a little higher");
  await page
    .getByRole("button", { name: "That’s my high limit", exact: true })
    .click();
  await page.getByRole("button", { name: "Use training range" }).click();
  const saved = JSON.parse((await savedRange(page))!);
  expect(saved.profile.comfortable.low).toBeCloseTo(60.2, 1);
  expect(saved.profile.comfortable.high).toBeCloseTo(62.2, 1);
});

test("leaving a range measurement releases the microphone without changing data", async ({
  page,
}) => {
  await synthesizeMic(page, midiToHz(60));
  await page.goto("./#registertest");
  await page.getByRole("button", { name: "Find my starting note" }).click();
  await expect(page.locator(".countdown")).toBeVisible();
  await page.getByRole("button", { name: "Stop measurement" }).click();
  await expect(
    page.getByRole("button", { name: "Find my starting note" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Find my starting note" }).click();
  await expect(page.locator(".countdown")).toBeVisible();
  await page.getByRole("button", { name: "Exit range test" }).click();
  await expect
    .poll(() => page.evaluate(() => (window as any).stoppedTracks))
    .toBe(2);
  expect(await savedRange(page)).toBeNull();
  expect(await history(page)).toEqual([]);
});
