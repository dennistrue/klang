import { expect, test } from "@playwright/test";
import { attempt } from "../src/core/learning.test-helper";
import { synthesizeMic } from "./helpers";

test("sine support persists, produces a tuned oscillator and releases it on stop", async ({
  page,
}) => {
  await synthesizeMic(page);
  await page.addInitScript(() => {
    const calls: { type: OscillatorType; hz: number; stopped: boolean }[] = [];
    Object.assign(window, { oscillatorCalls: calls });
    const create = AudioContext.prototype.createOscillator;
    AudioContext.prototype.createOscillator = function () {
      const node = create.call(this),
        start = node.start.bind(node),
        stop = node.stop.bind(node);
      let record: (typeof calls)[number];
      node.start = (when) => {
        start(when);
        record = { type: node.type, hz: node.frequency.value, stopped: false };
        calls.push(record);
      };
      node.stop = (when) => {
        stop(when);
        if (record) record.stopped = true;
      };
      return node;
    };
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("./#indstillinger");
  await page
    .getByRole("combobox", { name: "Support sound" })
    .selectOption("sine");
  await page.reload();
  await expect(
    page.getByRole("combobox", { name: "Support sound" }),
  ).toHaveValue("sine");
  await page.goto("./#oevelse/follow");
  await expect(
    page.getByRole("combobox", { name: "Support sound" }),
  ).toHaveValue("sine");
  const start = page.getByRole("button", { name: "Start singing along" });
  await expect(start).toBeDisabled();
  await page.getByRole("checkbox", { name: "I’m wearing headphones" }).check();
  await start.click();
  const read = () =>
    page.evaluate(
      () =>
        (
          window as unknown as {
            oscillatorCalls: { type: string; hz: number; stopped: boolean }[];
          }
        ).oscillatorCalls,
    );
  await expect.poll(async () => (await read()).length).toBe(2);
  expect((await read()).at(-1)).toMatchObject({ type: "sine", stopped: false });
  expect((await read()).at(-1)!.hz).toBeCloseTo(277.1826, 2);
  await page.getByRole("button", { name: "Stop the note" }).click();
  expect((await read()).every((call) => call.stopped)).toBe(true);
  await page.goto("./#oevelse/match");
  await expect(
    page.getByRole("combobox", { name: "Support sound" }),
  ).toHaveCount(0);
});

test("retired games disappear from the path and old practice links but their results remain readable", async ({
  page,
}) => {
  const old = [attempt("detective-1"), attempt("transpose-1")];
  await page.addInitScript(
    (old) => localStorage.setItem("klang.history.v1", JSON.stringify(old)),
    old,
  );
  await page.goto("./");
  await expect(page.locator(".trail-node")).toHaveCount(30);
  await expect(
    page.locator(
      '[id^="trin-detective-"], [id^="trin-glide-"], [id^="trin-memory-"], [id^="trin-transpose-"]',
    ),
  ).toHaveCount(0);
  for (const id of ["detective", "glide", "memory", "transpose"]) {
    await page.goto(`./#pas/free/game-${id}`);
    await expect(page).toHaveURL(/#sti$/);
    await expect(page.locator("html")).toHaveAttribute("data-surface", "paper");
    await expect(
      page.getByRole("button", { name: "Start session", exact: true }),
    ).toHaveCount(0);
  }
  for (const hash of [
    "pas/path/transpose-1",
    "pas/path/melody-3",
    "oevelse/old-id",
    "niveau/old-id",
  ]) {
    await page.goto(`./#${hash}`);
    await expect(page).toHaveURL(/#sti$/);
    await expect(page.locator(".next-lesson")).toBeVisible();
  }
  await page.goto("./#history/transpose-1");
  await expect(
    page.getByRole("heading", { name: "Transpose It · level 1" }),
  ).toBeVisible();
  await expect(page.locator("tbody tr")).toHaveCount(1);
  await page.getByRole("link", { name: "Back to the path" }).click();
  await expect(page).toHaveURL(/#sti$/);
  await page.goto("./#history/detective-1");
  await expect(
    page.getByRole("heading", { name: "Pitch Detective · level 1" }),
  ).toBeVisible();
  await expect(page.locator("tbody tr")).toHaveCount(1);
});
