import { test, expect } from "@playwright/test";
import { attempt } from "../src/core/learning.test-helper";
import { synthesizeMic } from "./helpers";
import { midiToHz } from "../src/core/exercises";
const DAY = 86400000;
const profile = (age: number) => {
  const at = new Date(Date.now() - age * DAY).toISOString();
  const comfortable = { low: 55.2, high: 65.4 },
    training = { low: 57, high: 64 };
  return {
    ...training,
    profile: {
      version: 1,
      active: true,
      comfortable,
      testedAt: at,
      adjustedAt: at,
      nextSide: "low",
      changes: [{ at, kind: "test", comfortable, training }],
    },
  };
};
test("optional retest reminder can be snoozed across reloads without changing range", async ({
  page,
}) => {
  const saved = profile(35);
  await page.addInitScript((saved) => {
    if (!localStorage.getItem("klang.range.v1"))
      localStorage.setItem("klang.range.v1", JSON.stringify(saved));
  }, saved);
  await page.goto("./");
  await expect(
    page.getByRole("heading", { name: "Time to revisit your range?" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Remind me next week" }).click();
  await page.reload();
  await expect(
    page.getByRole("complementary", { name: "Optional range check" }),
  ).toHaveCount(0);
  const next = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("klang.range.v1")!),
  );
  expect([next.low, next.high]).toEqual([57, 64]);
  expect(Date.parse(next.profile.snoozeUntil)).toBeGreaterThan(Date.now());
});
for (const accepted of [true, false])
  test(`small range exploration ${accepted ? "extends only after confirmation" : "keeps limits when uncomfortable"}`, async ({
    page,
  }) => {
    test.setTimeout(35000);
    const saved = profile(10);
    const history = [8, 6, 3].map((age, i) => ({
      ...attempt("match-1", String(i), 90),
      date: new Date(Date.now() - age * DAY).toISOString(),
    }));
    await page.addInitScript(
      ({ saved, history }) => {
        localStorage.setItem("klang.range.v1", JSON.stringify(saved));
        localStorage.setItem("klang.history.v1", JSON.stringify(history));
      },
      { saved, history },
    );
    await synthesizeMic(page, midiToHz(54.1));
    await page.goto("./");
    await expect(
      page.getByRole("heading", { name: "A little more room?" }),
    ).toBeVisible();
    await page.getByRole("link", { name: "Try a small range check" }).click();
    await page
      .getByRole("button", { name: "Try a little lower", exact: true })
      .click();
    await expect(page.locator(".comfort-live")).toBeVisible({ timeout: 8000 });
    await page.screenshot({
      path: "test-results/range-live.png",
      fullPage: true,
    });
    await expect(
      page.getByRole("heading", {
        name: "Did that feel and sound comfortable?",
      }),
    ).toBeVisible({ timeout: 9000 });
    const read = () =>
      page.evaluate(() => JSON.parse(localStorage.getItem("klang.range.v1")!));
    expect(await read()).toEqual(saved);
    if (accepted) {
      await page.getByRole("button", { name: "Yes, comfortable" }).click();
      expect(await read()).toEqual(saved);
      await page.getByRole("button", { name: "Use training range" }).click();
      const next = await read();
      expect(next.low).toBe(56);
      expect(next.high).toBe(64);
      expect(next.profile.comfortable.low).toBeCloseTo(54.1, 1);
      expect(next.profile.testedAt).toBe(saved.profile.testedAt);
      expect(next.profile.nextSide).toBe("high");
      expect(next.profile.changes).toHaveLength(2);
    } else {
      await page
        .getByRole("button", { name: "Not comfortable — keep my limit" })
        .click();
      const next = await read();
      expect(next.profile.comfortable).toEqual(saved.profile.comfortable);
      expect(next.profile.changes).toHaveLength(1);
      expect([next.low, next.high]).toEqual([57, 64]);
    }
    await expect(page.getByRole("heading", { name: "Settings" })).toBeVisible();
    expect(
      await page.evaluate(
        () => JSON.parse(localStorage.getItem("klang.history.v1")!).length,
      ),
    ).toBe(3);
  });
