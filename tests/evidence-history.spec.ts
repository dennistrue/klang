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

test("the first lesson charts true time on target and leaves missing old measurements blank", async ({
  page,
}) => {
  const targets = [{ midi: 60, start: 0, duration: 3 }];
  const { stepById, stepExercise } = await import("../src/core/curriculum");
  const { midiToHz } = await import("../src/core/exercises");
  const history = [null, 0, 19, 21, 40].map((count) => {
    const a = attempt("match-1", "C4", 70);
    a.evidence = makeEvidence(
      stepExercise(stepById("match-1")!),
      targets,
      Array.from({ length: count ?? 23 }, (_, i) => ({
        time: i * 0.05,
        hz: midiToHz(60),
      })),
      { monitorLevel: 0, presentation: "full", reference: "session" },
    );
    a.metrics = a.evidence.take.metrics;
    if (count === null) delete a.evidence.take.notes[0].matchedSeconds;
    return a;
  });
  await page.addInitScript(
    (h) => localStorage.setItem("klang.history.v1", JSON.stringify(h)),
    history,
  );
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("./#history/match-1");
  await page.getByRole("button", { name: "On target", exact: true }).click();
  await expect(
    page.getByRole("img", { name: "On target over 5 attempts" }),
  ).toBeVisible();
  await expect(page.locator(".history-chart > svg circle")).toHaveCount(4);
  await expect(
    page.locator(".history-chart > svg .history-goal-line"),
  ).toHaveCount(1);
  await expect(page.locator(".history-chart h2")).toContainText("1s");
  await expect(page.locator("tbody tr").last()).toContainText("—");
  await expect(page.locator("tbody tr").nth(2)).toContainText("0.95s");
  await expect(page.locator("tbody tr").nth(1)).toContainText("1.05s");
  await expect(page.locator("tbody tr").nth(3)).toContainText("0s");
  await expect(page.locator("th").nth(1)).toHaveText("On target");
  await expect(page.locator("tbody tr").nth(2).locator("td").nth(1)).toHaveText(
    "0.95s",
  );
  await expect(page.locator(".history-chart .axis-label").nth(1)).toHaveText(
    "1",
  );
  await page.screenshot({
    path:
      (process.env.KLANG_SCREENSHOTS || "test-results/screens") +
      "/on-target-history.png",
    fullPage: true,
    animations: "disabled",
  });
  await page.setViewportSize({ width: 320, height: 640 });
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(320);
  expect(
    await page
      .locator("th")
      .nth(1)
      .evaluate((el) => el.getBoundingClientRect().right),
  ).toBeLessThan(320);
  await page.getByRole("button", { name: "Score", exact: true }).click();
  await expect(page.locator("th").nth(1)).toHaveText("Score");
  await expect(page.locator(".history-chart > svg circle")).toHaveCount(5);
  await expect(
    page.locator(".history-chart > svg .history-goal-line"),
  ).toHaveCount(0);
});
