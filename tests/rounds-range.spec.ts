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
async function measureBoth(page: Page) {
  await page.getByRole("button", { name: "Mål min dybe tone" }).click();
  await expect(
    page.getByRole("heading", { name: "Og hvor lyst?" }),
  ).toBeVisible({ timeout: 11000 });
  await page.getByRole("button", { name: "Mål min lyse tone" }).click();
  await expect(
    page.getByRole("heading", { name: "Her ligger din stemme" }),
  ).toBeVisible({ timeout: 11000 });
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
      `Forløb ${i + 1} af 5`,
    );
    await page
      .getByRole("button", { name: "Afspil reference", exact: true })
      .click();
    await expect(
      page.getByRole("heading", { name: "Nu er det din tur" }),
    ).toBeVisible({ timeout: 7000 });
    await page.getByRole("button", { name: "Syng nu", exact: true }).click();
    await expect(page.locator(".result")).toBeVisible({ timeout: 10000 });
    const score = Number(
      await page.locator(".score-ring strong").textContent(),
    );
    expect(score).toBeGreaterThanOrEqual(95);
    scores.push(score);
    await expect(
      page.getByRole("button", { name: "Næste øvelsestype" }),
    ).toHaveCount(0);
    await page
      .getByRole("button", {
        name: i === 4 ? "Se rundens resultat" : "Næste forløb",
        exact: true,
      })
      .click();
  }
  await expect(
    page.getByRole("heading", { name: "Runden er gennemført!" }),
  ).toBeVisible();
  await expect(page.locator(".round-results > div")).toHaveCount(5);
  await expect(page.locator(".score-ring strong")).toHaveText(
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
  await page.getByRole("button", { name: "Ny runde", exact: true }).click();
  await expect(page.locator(".lesson-meta")).toContainText("Forløb 1 af 5");
  expect(await history(page)).toHaveLength(5);
  await page.getByRole("button", { name: "Afslut øvelse" }).click();
  await page.getByRole("link", { name: "Udvikling", exact: true }).click();
  await expect(
    page.getByRole("combobox", { name: "Toneforløb" }).locator("option"),
  ).toHaveCount(5);
  await expect(page.locator("tbody tr")).toHaveCount(1);
});

test("range test measures real microphone pitches offline and applies only after confirmation", async ({
  page,
  context,
}) => {
  test.setTimeout(40000);
  await page.setViewportSize({ width: 390, height: 844 });
  await synthesizeMic(page, [48, 67].map(midiToHz));
  await page.goto("./#indstillinger");
  await page.getByRole("button", { name: /Mellem G3–G4/ }).click();
  const previous = await savedRange(page);
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await context.setOffline(true);
  await page.reload();
  await page.getByRole("link", { name: /Find dit stemmeregister/ }).click();
  await page.screenshot({
    path: "test-results/range-start-mobile.png",
    fullPage: true,
    animations: "disabled",
  });
  await measureBoth(page);
  await expect(page.locator(".range-result strong")).toHaveText(["C3", "G4"]);
  expect(await savedRange(page)).toBe(previous);
  expect(await history(page)).toEqual([]);
  await page.screenshot({
    path: "test-results/range-result-mobile.png",
    fullPage: true,
    animations: "disabled",
  });
  for (const width of [320, 390, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    await assertFits(page);
  }
  await page.getByRole("button", { name: "Hør de to toner" }).click();
  await expect(
    page.getByRole("button", { name: "Brug dette register" }),
  ).toBeDisabled();
  await expect(
    page.getByRole("button", { name: "Hør de to toner" }),
  ).toBeVisible({ timeout: 6000 });
  await page.getByRole("button", { name: "Brug dette register" }).click();
  await expect(
    page.getByRole("heading", { name: "Dit rum. Din stemme." }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole("combobox", { name: "Laveste tone" }),
  ).toHaveValue("48");
  await expect(
    page.getByRole("combobox", { name: "Højeste tone" }),
  ).toHaveValue("67");
  expect(await history(page)).toEqual([]);
});

test("a narrow measured range cannot replace the existing range and can be retried", async ({
  page,
}) => {
  test.setTimeout(30000);
  await synthesizeMic(page, [57, 59].map(midiToHz));
  await page.goto("./#indstillinger");
  await page.getByRole("button", { name: /Lyst C4–C5/ }).click();
  const previous = await savedRange(page);
  await page.getByRole("link", { name: /Find dit stemmeregister/ }).click();
  await measureBoth(page);
  await expect(page.getByRole("alert")).toContainText("for smalt");
  await expect(
    page.getByRole("button", { name: "Brug dette register" }),
  ).toBeDisabled();
  expect(await savedRange(page)).toBe(previous);
  await page.getByRole("button", { name: "Mål igen" }).click();
  await expect(
    page.getByRole("heading", { name: "Hvor dybt synger du?" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Afslut registertest" }).click();
  expect(await savedRange(page)).toBe(previous);
});

test("leaving a range measurement releases the microphone without changing data", async ({
  page,
}) => {
  await synthesizeMic(page, midiToHz(48));
  await page.goto("./#registertest");
  await page.getByRole("button", { name: "Mål min dybe tone" }).click();
  await expect(page.locator(".countdown")).toBeVisible();
  await page.getByRole("button", { name: "Stop målingen" }).click();
  await expect(
    page.getByRole("button", { name: "Mål min dybe tone" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Mål min dybe tone" }).click();
  await expect(page.locator(".countdown")).toBeVisible();
  await page.getByRole("button", { name: "Afslut registertest" }).click();
  await expect
    .poll(() =>
      page.evaluate(
        () => (window as unknown as { stoppedTracks: number }).stoppedTracks,
      ),
    )
    .toBe(2);
  expect(await savedRange(page)).toBeNull();
  expect(await history(page)).toEqual([]);
});
