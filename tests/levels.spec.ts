import { test, expect } from "@playwright/test";
import type { Page } from "@playwright/test";
import { LEVELS, LEVEL_PROTOCOL, nextLevelTask } from "../src/core/levels";
import { GENERATOR_VERSION, sequenceName } from "../src/core/practice";
import { midiToHz } from "../src/core/exercises";
import { SCORING_VERSION } from "../src/core/scoring";
import type { Attempt } from "../src/core/storage";
import { synthesizeMic } from "./helpers";

const range = { low: 55, high: 67 };
const rng = () => 0.999999;
function pass(exerciseId: string, notes: string): Attempt {
  return {
    id: `${exerciseId}-${notes}`,
    date: "2026-12-07T10:00:00Z",
    exerciseId,
    notes,
    key: notes,
    version: SCORING_VERSION,
    practice: {
      mode: "varied",
      range,
      generator: GENERATOR_VERSION,
      level: { id: LEVELS[0].id, protocol: LEVEL_PROTOCOL, firstAttempt: true },
    },
    metrics: {
      score: 100,
      accuracy: 100,
      stability: 100,
      onset: 100,
      coverage: 1,
      accuracyCents: 0,
      stabilityCents: 0,
      onsetCents: 0,
    },
  };
}
async function sing(page: Page) {
  await page
    .getByRole("button", { name: "Afspil reference", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Syng nu", exact: true }),
  ).toBeVisible({ timeout: 8000 });
  await page.getByRole("button", { name: "Syng nu", exact: true }).click();
  await expect(page.locator(".result")).toBeVisible({ timeout: 12000 });
}

test("new trail gates steps while free practice stays open", async ({
  page,
}) => {
  await page.goto("./#sti");
  await expect(page.locator(".trail-node")).toHaveCount(18);
  await page
    .getByRole("button", {
      name: "Hold tonen, niveau 1, 0 af 3 godkendt, låst",
      exact: true,
    })
    .click();
  await expect(page.getByRole("dialog")).toContainText(
    "Gennemfør de tidligere trin",
  );
  await expect(
    page.getByRole("button", { name: "Start fem forløb" }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "Luk trin" }).click();
  await page.getByRole("link", { name: "Øvelser", exact: true }).click();
  await page
    .getByRole("button", { name: "Vælg En lille melodi", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Start passet", exact: true }),
  ).toBeVisible();
});

test("only a fresh passing performance unlocks the next level; retries, reload and offline retain honest progress", async ({
  page,
  context,
}) => {
  test.setTimeout(80000);
  const history = LEVELS[0].exercises
    .flatMap((id) => [pass(id, "C4"), pass(id, "D4")])
    .filter((a) => !(a.exerciseId === "match" && a.notes === "D4"));
  const first = nextLevelTask(LEVELS[0], history, range, undefined, false, rng);
  const firstNotes = sequenceName(first.targets);
  const failed = pass("match", firstNotes);
  failed.metrics = { ...failed.metrics, score: 15, accuracyCents: 300 };
  const retry = pass("match", firstNotes);
  retry.practice!.level!.firstAttempt = false;
  const second = nextLevelTask(
    LEVELS[0],
    [...history, failed, retry],
    range,
    "match",
    false,
    rng,
  );
  // The repeated successful target is deliberately excluded from actual credits.
  await synthesizeMic(page, [
    midiToHz(first.targets[0].midi + 3),
    midiToHz(first.targets[0].midi),
    midiToHz(second.targets[0].midi),
  ]);
  await page.addInitScript(
    ({ history }) => {
      Math.random = () => 0.999999;
      if (!localStorage.getItem("levels-test-seeded")) {
        localStorage.setItem("klang.history.v1", JSON.stringify(history));
        localStorage.setItem("levels-test-seeded", "true");
      }
    },
    { history },
  );
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("./");
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await context.setOffline(true);
  await page.goto(`./#niveau/${LEVELS[0].id}`);
  await expect(
    page.getByRole("progressbar", { name: "Niveauets fremdrift" }),
  ).toHaveAttribute("aria-valuenow", "5");
  const original = await page.locator(".lane-note text").allTextContents();
  await sing(page);
  await expect(page.locator(".level-result-note")).toContainText(
    "Ikke godkendt endnu",
  );
  await page.getByRole("button", { name: "Prøv igen", exact: true }).click();
  expect(await page.locator(".lane-note text").allTextContents()).toEqual(
    original,
  );
  await sing(page);
  expect(
    Number(await page.locator(".score-value strong").textContent()),
  ).toBeGreaterThanOrEqual(95);
  await expect(page.locator(".level-result-note")).toContainText(
    "Gentagelsen er fri øvelse",
  );
  await expect(
    page.getByRole("progressbar", { name: "Niveauets fremdrift" }),
  ).toHaveAttribute("aria-valuenow", "5");
  await page.getByRole("button", { name: "Næste øvelse", exact: true }).click();
  expect(await page.locator(".lane-note text").allTextContents()).not.toEqual(
    original,
  );
  expect(
    (await page.locator(".lane-note text").allTextContents()).join(" → "),
  ).toBe(sequenceName(second.targets));
  await sing(page);
  await expect(page.locator(".level-result-note")).toHaveText(
    "Forløbet er godkendt til niveauet.",
  );
  await expect(
    page.getByRole("progressbar", { name: "Niveauets fremdrift" }),
  ).toHaveAttribute("aria-valuenow", "6");
  const saved: Attempt[] = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("klang.history.v1")!),
  );
  expect(saved.slice(-3).map((a) => a.practice?.level?.firstAttempt)).toEqual([
    true,
    false,
    true,
  ]);
  await page.getByRole("button", { name: "Se niveauets resultat" }).click();
  await expect(
    page.getByRole("heading", { name: "Niveauet er bestået" }),
  ).toBeVisible();
  await page.screenshot({
    path: "test-results/level-completed.png",
    fullPage: true,
  });
  await page.getByRole("button", { name: "Fortsæt til niveau 2" }).click();
  await expect(page.locator(".lesson-meta")).toContainText("Niveau 2");
  await page.goto("./#sti");
  await page.reload();
  await page.getByText("Dine tidligere niveauer", { exact: true }).click();
  await expect(
    page.getByText("Find dit leje: bestået", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", {
      name: "Find tonen, niveau 1, 0 af 3 godkendt",
      exact: true,
    }),
  ).toBeVisible();
});
