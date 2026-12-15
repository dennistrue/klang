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

test("saved results are easy to open, scroll and export separately from deletion", async ({
  page,
}) => {
  const { readFile } = await import("node:fs/promises");
  const history = JSON.stringify([attempt()]);
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto("./#indstillinger");
  await page.evaluate(
    (json) => localStorage.setItem("klang.history.v1", json),
    history,
  );
  await page.reload();
  const saved = () =>
    page.evaluate(() => localStorage.getItem("klang.history.v1"));
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const open = page.getByRole("link", { name: "All saved results" });
  const download = button("Export history");
  const remove = button("Delete history");
  await open.scrollIntoViewIfNeeded();
  await page.evaluate(() => document.fonts.ready);
  for (const action of [open, download, remove]) {
    await expect(action).toBeVisible();
    const box = (await action.boundingBox())!;
    expect(box.height).toBeGreaterThanOrEqual(44);
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(320);
  }
  const linkBox = (await open.boundingBox())!;
  expect(linkBox.y + linkBox.height + 44).toBeLessThan(
    (await remove.boundingBox())!.y,
  );
  await open.click();
  const region = page.getByRole("region", { name: "All attempts" });
  await expect(region.locator("tbody tr")).toHaveCount(1);
  await region.focus();
  await page.keyboard.press("ArrowRight");
  await expect
    .poll(() => region.evaluate((el) => el.scrollLeft))
    .toBeGreaterThan(0);
  await page.goto("./#indstillinger");
  const pending = page.waitForEvent("download");
  await download.click();
  const file = await pending;
  expect(file.suggestedFilename()).toMatch(
    /^pitch-story-history-\d{4}-\d{2}-\d{2}\.json$/,
  );
  expect(await readFile(await file.path(), "utf8")).toEqual(history);
  await remove.click();
  await expect(button("Keep history")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(remove).toBeFocused();
  await remove.click();
  await button("Keep history").click();
  expect(await saved()).toBe(history);
  await remove.click();
  await button("Yes, delete history").click();
  await expect(page.locator(".history-settings [role=status]")).toHaveText(
    "History deleted.",
  );
  await expect(remove).toBeFocused();
  expect(await saved()).toBeNull();
  await page.goto("./#sti");
  await expect(button("Start first lesson")).toBeVisible();
});

test("settings show storage failures at the affected controls and leave results intact", async ({
  page,
}) => {
  const history = JSON.stringify([attempt()]);
  await page.addInitScript((h) => {
    localStorage.setItem("klang.history.v1", h);
    const set = Storage.prototype.setItem,
      remove = Storage.prototype.removeItem;
    let first = true;
    Storage.prototype.setItem = function (key, value) {
      if (key === "klang.volume.v1" && first) {
        first = false;
        throw new DOMException("Full", "QuotaExceededError");
      }
      return set.call(this, key, value);
    };
    Storage.prototype.removeItem = function (key) {
      if (key === "klang.history.v1")
        throw new DOMException("Unavailable", "SecurityError");
      return remove.call(this, key);
    };
  }, history);
  await page.goto("./#indstillinger");
  const volume = page.getByRole("slider", { name: /Playback volume/ });
  const audioError = page.locator(".audio-settings [role=alert]");
  await volume.press("ArrowLeft");
  await expect(audioError).toContainText("volume could not be saved");
  await volume.press("ArrowLeft");
  await expect(audioError).toHaveCount(0);
  await page
    .getByRole("button", { name: "Delete history", exact: true })
    .click();
  await page.getByRole("button", { name: "Yes, delete history" }).click();
  const savedError = page.locator(".history-settings [role=alert]");
  await expect(savedError).toHaveText("History could not be deleted.");
  await page.getByRole("button", { name: "Keep history" }).click();
  await expect(savedError).toHaveCount(0);
  expect(
    await page.evaluate(() => localStorage.getItem("klang.history.v1")),
  ).toBe(history);
});
