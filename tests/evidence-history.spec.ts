import { test, expect } from "@playwright/test";
import { attempt, range, seeded } from "../src/core/learning.test-helper";
import { gameExercise, makeGameRound, scoreGame } from "../src/core/games";
import { makeEvidence, exactHistoryKey } from "../src/core/evidence";
import { variedHistoryKey } from "../src/core/practice";

test("history keeps legacy tasks and new evidence separate after an offline reload", async ({
  page,
  context,
}) => {
  const old = attempt("memory-3"),
    other = structuredClone(old);
  other.id = "old-other";
  other.practice!.curriculum!.task = "other";
  other.game!.signature += "different distraction";
  const current = attempt("memory-3"),
    trial = makeGameRound("memory", 3, range, [], seeded())[0];
  const measured = scoreGame(trial, []);
  current.game = measured.game;
  current.metrics = measured.metrics;
  current.evidence = makeEvidence(
    gameExercise("memory", 3),
    trial.targets,
    [],
    {
      challenge: trial.game,
      presentation: "memory:3:v1",
      monitorLevel: 0,
      reference: "session",
    },
  );
  const history = [old, other, current];
  await page.addInitScript((history) => {
    if (!localStorage.getItem("klang.history.v1"))
      localStorage.setItem("klang.history.v1", JSON.stringify(history));
  }, history);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("./#udvikling");
  await page
    .getByRole("combobox", { name: "Exercise", exact: true })
    .selectOption("game-memory");
  await expect(page.locator("tbody tr")).toHaveCount(1);
  await expect(page.getByText(/Recorded settings match/)).toBeVisible();
  const select = page.getByRole("combobox", { name: "Sequence", exact: true });
  await expect(select.locator("option")).toHaveCount(5);
  await select.selectOption(variedHistoryKey(old)!);
  await expect(page.locator("tbody tr")).toHaveCount(2);
  await expect(page.getByText(/Legacy measurements: full task/)).toBeVisible();
  await select.selectOption(exactHistoryKey(old));
  await expect(page.locator("tbody tr")).toHaveCount(1);
  await select.selectOption(exactHistoryKey(other));
  await expect(page.locator("tbody tr")).toHaveCount(1);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await context.setOffline(true);
  await page.reload();
  await page
    .getByRole("combobox", { name: "Exercise", exact: true })
    .selectOption("game-memory");
  await expect(page.locator("tbody tr")).toHaveCount(1);
  expect(
    await page.evaluate(() =>
      JSON.parse(localStorage.getItem("klang.history.v1")!),
    ),
  ).toEqual(history);
  await page.screenshot({
    path: "test-results/evidence-history-mobile.png",
    fullPage: true,
  });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});
