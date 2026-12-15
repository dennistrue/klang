import { test, expect } from "@playwright/test";
import { midiToHz } from "../src/core/exercises";
import { stepById, stepRound } from "../src/core/curriculum";
import { attempt, range, seeded } from "../src/core/learning.test-helper";
import { makeStepPlan } from "../src/core/plans";
import { synthesizeMic, sampleClockMic } from "./helpers";

const screens = process.env.KLANG_SCREENSHOTS || "test-results/screens";
test("one real match and four misses still open Chapter 2, persist offline, and retain every raw score", async ({
  page,
  context,
}) => {
  test.setTimeout(80000);
  const first = stepRound(
    stepById("match-1")!,
    range,
    [],
    () => 0.999999,
  )[0][0];
  await synthesizeMic(page, midiToHz(first.midi + 0.34));
  await page.addInitScript(() => {
    Math.random = () => 0.999999;
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("./");
  await expect(
    page.locator("#trin-interval-1 .trail-node"),
  ).toHaveAccessibleName(/locked/);
  await page.getByRole("button", { name: "Start first lesson" }).click();
  await expect(
    page.getByRole("heading", { name: "Match one note" }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: /Find your range/ }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Start session", exact: true })
    .click();
  await expect(page.locator(".phase-reference")).toBeVisible({
    timeout: 11000,
  });
  await expect(page.locator(".session-cue h1")).toHaveText(/Sing in [123]/, {
    timeout: 6000,
  });
  await expect(page.locator(".session-cue h1")).toHaveText("Hold it there", {
    timeout: 5000,
  });
  await expect(page.getByText("1 second matched!")).toBeVisible({
    timeout: 3000,
  });
  await expect(page.locator(".pitch-lane")).toHaveClass(/on-pitch/);
  await page.screenshot({
    path: screens + "/starter-hit.png",
    animations: "disabled",
  });
  await expect(page.locator(".turn-result")).toContainText("Note matched!", {
    timeout: 5000,
  });
  await expect(page.locator(".session-top")).toContainText("Goal reached");
  await page.screenshot({
    path: screens + "/starter-rest.png",
    animations: "disabled",
  });
  await expect(
    page.getByRole("heading", { name: "You found it!" }),
  ).toBeVisible({ timeout: 53000 });
  await expect(page.locator(".path-gains")).toContainText("Chapter 2 unlocked");
  await expect(page.locator(".path-gains")).toContainText("bronze earned");
  await expect(
    page.locator(".session-results [aria-label=Passed]"),
  ).toHaveCount(1);
  const saved = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("klang.history.v1")!),
  );
  expect(saved).toHaveLength(5);
  const timeGoal = page.getByRole("progressbar", {
    name: "Best time on target",
  });
  await expect(timeGoal).toHaveAttribute("aria-valuenow", "100");
  await expect(page.locator(".first-goal")).toContainText("Goal · 1s");
  await expect(page.locator(".first-goal strong")).toHaveText(
    Number(saved[0].evidence.take.notes[0].matchedSeconds.toFixed(2)) + "s",
  );
  await expect(page.locator(".turn-time [aria-label=Passed]")).toHaveCount(1);
  await expect(page.locator(".review-scores")).toContainText(
    `Best ${saved[0].metrics.score}/100`,
  );
  await expect(page.locator(".turn-score")).toHaveText(
    saved.map((a: any) => String(a.metrics.score)),
  );
  const mean = Math.round(
    saved.reduce((n: number, a: any) => n + a.metrics.score, 0) / saved.length,
  );
  await expect(page.locator(".review-scores")).toContainText(
    `Average ${mean}/100`,
  );
  expect(saved[0].metrics.score).toBeLessThan(80);
  expect(saved[0].evidence.take.notes[0].matchedSeconds).toBeGreaterThan(2.8);
  expect(
    saved
      .slice(1)
      .every((a: any) => a.evidence.take.notes[0].matchedSeconds < 1),
  ).toBe(true);
  await page.screenshot({
    path: screens + "/starter-result.png",
    fullPage: true,
    animations: "disabled",
  });
  await page.getByRole("button", { name: "Back to the path" }).click();
  await expect(page.locator("#trin-interval-1 .trail-node")).toHaveAttribute(
    "aria-current",
    "step",
  );
  await page.evaluate(() => navigator.serviceWorker.ready);
  await context.setOffline(true);
  await page.goto("./#sti");
  await page.reload();
  await expect(page.locator(".next-lesson h1")).toHaveText("Intervals 1");
  await expect(page.locator("#trin-match-1 .trail-node")).toHaveAccessibleName(
    /bronze medal/,
  );
  await page.screenshot({
    path: screens + "/starter-next.png",
    animations: "disabled",
  });
  await page.getByRole("button", { name: "Continue your path" }).click();
  await expect(
    page.getByRole("heading", { name: "Intervals · level 1" }),
  ).toBeVisible();
});

test("silence sends a returning singer to the mic check instead of awarding praise or progress", async ({
  page,
}) => {
  test.setTimeout(35000);
  const base = makeStepPlan(stepById("match-1")!, range, [], "path", seeded());
  const plan = {
    ...base,
    kind: "daily",
    minutes: 10,
    headphones: true,
    focusStep: "match-1",
    tasks: base.tasks.slice(0, 1),
  };
  await synthesizeMic(page, 0);
  await page.addInitScript(
    (plan) =>
      localStorage.setItem(
        "pitch-story.daily.v4.55-67.true.10",
        JSON.stringify(plan),
      ),
    plan,
  );
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto("./#pas/daily");
  await page.getByText("Voice monitoring · Off").click();
  await page
    .getByRole("button", { name: "Start session", exact: true })
    .click();
  await expect(page.locator(".phase-reference")).toBeVisible({
    timeout: 10000,
  });
  await expect(page.locator(".session-cue")).toBeInViewport();
  await expect(
    page.getByRole("button", { name: "Pause", exact: true }),
  ).toBeInViewport();
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  await expect(
    page.getByRole("heading", { name: "No pitch detected" }),
  ).toBeVisible({ timeout: 15000 });
  await expect(page.locator(".path-gains")).toHaveCount(0);
  await expect(page.locator(".session-score")).toContainText("0/1");
  await page.screenshot({
    path: screens + "/no-input.png",
    fullPage: true,
    animations: "disabled",
  });
  await page.getByRole("link", { name: "Check your microphone" }).click();
  await expect(page.locator(".microphone-card")).toBeInViewport();
  await page.goto("./#sti");
  await expect(page.locator(".next-lesson .starter-help")).toHaveCount(0);
  const repeated = [attempt("support-1"), attempt("support-1")];
  await page.evaluate((turns) => {
    const saved = JSON.parse(localStorage.getItem("klang.history.v1")!);
    for (const turn of turns) {
      turn.metrics = saved[0].metrics;
      turn.notes = saved[0].notes;
      saved.push(turn);
    }
    localStorage.setItem("klang.history.v1", JSON.stringify(saved));
  }, repeated);
  await page.reload();
  await expect(page.locator(".next-lesson .starter-help")).toHaveText(
    "Check your microphone",
  );
  await expect(
    page.locator("#trin-interval-1 .trail-node"),
  ).toHaveAccessibleName(/locked/);
});

test("old qualifying practice opens the new path without modifying the stored measurements", async ({
  page,
}) => {
  const result = attempt("match-1", "D4", 65);
  result.metrics.coverage = 0.75;
  await page.addInitScript(
    (a) => localStorage.setItem("klang.history.v1", JSON.stringify([a])),
    result,
  );
  await page.goto("./");
  await expect(page.locator(".next-lesson h1")).toHaveText("Intervals 1");
  await expect(page.locator("#trin-match-1 .trail-node")).toHaveAccessibleName(
    /bronze medal/,
  );
  expect(
    await page.evaluate(() =>
      JSON.parse(localStorage.getItem("klang.history.v1")!),
    ),
  ).toEqual([result]);
});

test("resuming a mixed archived playlist leaves historical results intact and out of the active summary", async ({
  page,
}) => {
  const base = makeStepPlan(stepById("match-1")!, range, [], "path", seeded());
  const archived = attempt("transpose-1", "G4", 80);
  const live = attempt("match-1", "D4", 88);
  const tasks = [{ ...base.tasks[0], step: "transpose-1" }, base.tasks[1]];
  const history = [archived, live];
  history.forEach((a, i) => {
    const c = a.practice!.curriculum!;
    c.session = base.id;
    c.task = tasks[i].id;
  });
  const plan = { ...base, kind: "daily", minutes: 10, headphones: true, tasks };
  await page.addInitScript(
    ({ history, plan }) => {
      localStorage.setItem("klang.history.v1", JSON.stringify(history));
      localStorage.setItem(
        "pitch-story.daily.v4.55-67.true.10",
        JSON.stringify(plan),
      );
    },
    { history, plan },
  );
  await page.goto("./#pas/daily");
  await expect(page.locator(".session-results>div")).toHaveCount(1);
  await expect(page.locator(".session-results")).not.toContainText("Transpose");
  await expect(page.locator(".session-score")).toContainText("88");
  await expect(
    page.getByRole("button", { name: "Hear attempt 1", exact: true }),
  ).toBeDisabled();
  await expect(
    page.getByRole("button", { name: "Hear reference 1", exact: true }),
  ).toBeEnabled();
  expect(
    await page.evaluate(() =>
      JSON.parse(localStorage.getItem("klang.history.v1")!),
    ),
  ).toHaveLength(2);
});

test("the optional warm-up uses the upcoming lesson notes, stops the mic, and never gives practice credit", async ({
  page,
}) => {
  test.setTimeout(35000);
  await page.setViewportSize({ width: 390, height: 844 });
  await synthesizeMic(page, midiToHz(60.34));
  await page.addInitScript(() =>
    localStorage.setItem(
      "klang.range.v1",
      JSON.stringify({ low: 60, high: 61 }),
    ),
  );
  await page.goto("./#pas/path/match-1");
  await page.getByRole("button", { name: /Warm up first/ }).click();
  await expect(page.getByText("No score", { exact: true })).toBeVisible();
  await expect(page.locator(".follow-tone-picker button")).toHaveCount(2);
  const first = await page
    .locator(".follow-tone-picker [aria-pressed=true]")
    .innerText();
  await expect(
    page.getByRole("button", { name: "Start singing along" }),
  ).toBeDisabled();
  await page.getByRole("checkbox", { name: "I’m wearing headphones" }).check();
  await page
    .getByRole("combobox", { name: "Support sound" })
    .selectOption("sine");
  await page.getByRole("button", { name: "Start singing along" }).click();
  await expect(page.locator(".microphone-status")).toBeVisible({
    timeout: 8000,
  });
  await page
    .getByRole("button", { name: "Choose the note C4", exact: true })
    .click();
  await expect(page.locator(".follow-direction")).toContainText("There it is", {
    timeout: 5000,
  });
  await page.screenshot({
    path: screens + "/warmup.png",
    animations: "disabled",
    fullPage: true,
  });
  await page.getByRole("button", { name: "Back to the lesson" }).click();
  await expect(
    page.getByRole("heading", { name: "Match one note" }),
  ).toBeVisible();
  expect(await page.evaluate(() => (window as any).stoppedTracks)).toBe(1);
  expect(
    await page.evaluate(() => localStorage.getItem("klang.history.v1")),
  ).toBeNull();
  await page
    .getByRole("button", { name: "Start session", exact: true })
    .click();
  await expect(page.locator(".phase-reference .lane-note text")).toHaveText(
    first,
    { timeout: 10000 },
  );
  await page.getByRole("button", { name: "Pause", exact: true }).click();
  expect(await page.evaluate(() => (window as any).stoppedTracks)).toBe(2);
  expect(
    await page.evaluate(() => localStorage.getItem("klang.history.v1")),
  ).toBeNull();
});

test("later lessons explain their actual next goal and the earned starter medal survives a range change", async ({
  page,
}) => {
  const history = [
    attempt("match-1", "D4", 70),
    attempt("interval-1", "C4 → D4", 65),
  ];
  await page.addInitScript(
    (h) => localStorage.setItem("klang.history.v1", JSON.stringify(h)),
    history,
  );
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto("./");
  await page.getByRole("button", { name: "Continue your path" }).click();
  const goal = page.locator(".lesson-goal");
  await expect(goal.locator("summary")).toContainText("1 of 2");
  await expect(goal.locator("summary")).toContainText("Score 55+");
  await goal.locator("summary").click();
  await expect(goal).toContainText("45 cents");
  await expect(goal).toContainText("half of each note");
  await page.screenshot({
    path: screens + "/lesson-goal.png",
    fullPage: true,
    animations: "disabled",
  });
  await page.goto("./#pas/path/match-1");
  await expect(page.locator(".lesson-goal summary")).toContainText("silver");
  await expect(page.locator(".lesson-goal summary")).toContainText("Score 90+");
  await expect(page.locator(".sing-steps")).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: /Warm up first/ }),
  ).toBeVisible();
  await page.goto("./#indstillinger");
  await page.getByRole("button", { name: /Low C3–C4/ }).click();
  await page.goto("./#sti");
  await expect(page.locator("#trin-match-1 .trail-node")).toHaveAccessibleName(
    /bronze medal/,
  );
  await expect(
    page.locator("#trin-interval-1 .trail-node"),
  ).toHaveAccessibleName(/0 of 2/);
});

test("a singer below the selected range can reach the range test or try with support without losing attempts", async ({
  page,
}) => {
  test.setTimeout(85000);
  await page.setViewportSize({ width: 390, height: 844 });
  await sampleClockMic(page, { hz: midiToHz(49) });
  await page.addInitScript(() => {
    Math.random = () => 0.999999;
  });
  await page.goto("./");
  await page.getByRole("button", { name: "Start first lesson" }).click();
  await page
    .getByRole("button", { name: "Start session", exact: true })
    .click();
  await expect(page.locator(".session-cue h1")).toHaveText("Sing higher", {
    timeout: 15500,
  });
  await expect(page.locator(".turn-result")).toContainText("octave", {
    timeout: 5500,
  });
  await expect(page.locator(".session-summary h1")).toHaveText(
    "Practice complete",
    { timeout: 55000 },
  );
  await expect(page.locator(".result-tip")).toContainText(
    "below your training range",
  );
  await expect(page.locator(".path-gains")).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Try again", exact: true }),
  ).toBeVisible();
  await page.screenshot({
    path: screens + "/too-low-result.png",
    fullPage: true,
    animations: "disabled",
  });
  await page.getByRole("button", { name: /Try with support/ }).click();
  await expect(
    page.getByRole("combobox", { name: "Support sound" }),
  ).toBeVisible();
  await expect(page.locator(".sing-steps")).toContainText(
    "play again as you sing",
  );
  await page.getByRole("button", { name: "Exit session" }).click();
  await page.goto("./#sti");
  await expect(page.locator(".next-lesson h1")).toHaveText("Find your note");
  await expect(
    page.locator("#trin-interval-1 .trail-node"),
  ).toHaveAccessibleName(/locked/);
  await page.screenshot({
    path: screens + "/too-low-home.png",
    animations: "disabled",
  });
  await page.getByRole("link", { name: "Find your comfortable range" }).click();
  await expect(page.locator(".range-test")).toBeVisible();
  await page.getByRole("button", { name: "Exit range test" }).click();
  await expect(
    page.getByRole("button", { name: "Try five more notes" }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => JSON.parse(localStorage.getItem("klang.history.v1")!).length,
    ),
  ).toBe(5);
  expect(
    await page.evaluate(() => localStorage.getItem("klang.range.v1")),
  ).toBeNull();
});

test("denied mic permission in the first lesson offers a direct retry without a lost turn", async ({
  page,
}) => {
  test.setTimeout(30000);
  await page.setViewportSize({ width: 320, height: 568 });
  await synthesizeMic(page);
  await page.goto("./");
  await page.evaluate(() => {
    const mic = navigator.mediaDevices.getUserMedia.bind(
      navigator.mediaDevices,
    );
    let blocked = true;
    Object.defineProperty(navigator.mediaDevices, "getUserMedia", {
      configurable: true,
      value: async (constraints: MediaStreamConstraints) => {
        if (blocked) {
          blocked = false;
          throw new DOMException("Permission denied", "NotAllowedError");
        }
        return mic(constraints);
      },
    });
  });
  await page.getByRole("button", { name: "Start first lesson" }).click();
  await expect(
    page.getByRole("button", { name: /Warm up first/ }),
  ).toBeInViewport({ ratio: 0.99 });
  await page
    .getByRole("button", { name: "Start session", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Check your microphone" }),
  ).toBeVisible({ timeout: 8000 });
  await expect(page.getByRole("alert")).toContainText(
    "Microphone access is blocked",
  );
  await expect(
    page.getByRole("link", { name: /Open microphone test/ }),
  ).toHaveAttribute("href", "#indstillinger/mic");
  await expect(page.getByText("Take a breath")).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Try again", exact: true }),
  ).toBeInViewport();
  expect(
    await page.evaluate(() => localStorage.getItem("klang.history.v1")),
  ).toBeNull();
  await page.screenshot({
    path: screens + "/permission.png",
    fullPage: true,
    animations: "disabled",
  });
  await page.getByRole("button", { name: "Try again", exact: true }).click();
  await expect(page.locator(".phase-reference")).toBeVisible({
    timeout: 12000,
  });
  await expect(page.locator(".session-top")).toContainText("0/5");
  await page.setViewportSize({ width: 844, height: 390 });
  await expect(page.locator(".session-stage .pitch-lane")).toBeInViewport({
    ratio: 0.99,
  });
  await expect(
    page.getByRole("button", { name: "Pause", exact: true }),
  ).toBeInViewport({ ratio: 0.99 });
  await page.getByRole("button", { name: "Pause", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Resume session", exact: true }),
  ).toBeVisible();
  expect(await page.evaluate(() => (window as any).stoppedTracks)).toBe(1);
  expect(
    await page.evaluate(() => localStorage.getItem("klang.history.v1")),
  ).toBeNull();
});
