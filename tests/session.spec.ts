import { sampleClockMic } from "./helpers";
import {
  attempt as fixtureAttempt,
  passedThrough,
} from "../src/core/learning.test-helper";
import { test, expect, type Page } from "@playwright/test";
import { stepById, stepRound } from "../src/core/curriculum";
const screens = process.env.KLANG_SCREENSHOTS || "test-results/screens";
const range = { low: 55, high: 67 };
async function sessionMic(page: Page, stepId: string, recent: string[] = []) {
  await sampleClockMic(page);
  const targets = stepRound(stepById(stepId)!, range, recent, () => 0.999999);
  await page.addInitScript(
    ({ targets }) => {
      Math.random = () => 0.999999;
      const state = window as any;
      state.targetSequences = targets;
      state.captureWindows = [];
      const Native = window.AudioWorkletNode;
      window.AudioWorkletNode = class extends Native {
        constructor(
          context: BaseAudioContext,
          name: string,
          options?: AudioWorkletNodeOptions,
        ) {
          super(context, name, options);
          const windows = options?.processorOptions.windows;
          if (windows) {
            const { oscillator: osc } = state.testVoice;
            state.captureWindows = windows;
            windows.forEach((w: any, i: number) => {
              const base = w.startFrame / context.sampleRate;
              for (const n of state.targetSequences[i])
                osc.frequency.setValueAtTime(
                  440 * 2 ** ((n.midi - 69) / 12),
                  base + n.start - 0.025,
                );
              osc.frequency.setValueAtTime(900, base + w.duration + 0.03);
            });
          }
        }
      };
    },
    { targets },
  );
  return targets;
}

test("unified path, duration choices and node details fit iPhone screens", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("./");
  await expect(
    page.getByRole("heading", { name: "Your first note" }),
  ).toBeVisible();
  await expect(
    page.getByRole("navigation", { name: "Main navigation" }),
  ).toHaveCount(0);
  await expect(page.locator(".trail-node")).toHaveCount(30);
  await expect(
    page.getByRole("button", { name: "Start first lesson" }),
  ).toBeInViewport();
  await expect(page.locator(".next-lesson")).toContainText(/1.s[e]cond/);
  const sizes = await page
    .locator(".trail-chapter")
    .evaluateAll((chapters) =>
      chapters.map((c) => c.querySelectorAll(".trail-stop").length),
    );
  expect(sizes).toEqual([4, 6, 4, 6, 4, 6]);
  await page.screenshot({
    path: `${screens}/01-home.png`,
    animations: "disabled",
  });
  await page.locator("#trin-match-1 .trail-node").click();
  await expect(page.getByRole("dialog")).toContainText("Bronze goal");
  await page.screenshot({
    path: `${screens}/03-trin.png`,
    animations: "disabled",
  });
  await page.getByRole("button", { name: "Close step" }).click();
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    const overlap = await page
      .locator(".trail-chapter")
      .evaluateAll((chapters) =>
        chapters.some((c) => {
          const head = c
            .querySelector(".story-chapter")!
            .getBoundingClientRect();
          const bottom = c.getBoundingClientRect().bottom;
          return [...c.querySelectorAll(".trail-node,.stop-caption")].some(
            (n) => {
              const r = n.getBoundingClientRect();
              return (
                r.top < head.bottom ||
                r.bottom > bottom + 1 ||
                r.left < 0 ||
                r.right > innerWidth
              );
            },
          );
        }),
      );
    expect(overlap, `path items at ${width}px`).toBe(false);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  }
});

test("step panels keep the goal and lesson button together on a small phone and in landscape", async ({
  page,
}) => {
  await page.addInitScript(
    (h) => localStorage.setItem("klang.history.v1", JSON.stringify(h)),
    passedThrough(5),
  );
  await page.goto("./");
  const sheet = page.getByRole("dialog");
  for (const [width, height] of [
    [320, 568],
    [844, 390],
  ]) {
    await page.setViewportSize({ width, height });
    for (const [id, threshold] of [
      ["match-1", "90+"],
      ["harmony-3", "75+"],
      ["self-melody-2", "65+"],
    ]) {
      const step = page.locator(`#trin-${id} .trail-node`);
      await step.click();
      const goal = sheet.locator(".lesson-goal");
      await expect(goal.locator("summary")).toContainText(`Score ${threshold}`);
      await expect(goal.locator("p")).toBeHidden();
      await expect(sheet.locator(".primary")).toBeInViewport({ ratio: 0.99 });
      await expect(sheet.getByText("Scores & measurements")).toBeInViewport({
        ratio: 0.99,
      });
      await goal.locator("summary").click();
      await expect(goal.locator("p")).toContainText("cents on average");
      await expect(goal.locator("p")).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(step).toBeFocused();
    }
  }
});

test("the start button fits every lesson on a small phone and after rotation", async ({
  page,
}) => {
  test.setTimeout(45000);
  await page.addInitScript(
    (h) => localStorage.setItem("klang.history.v1", JSON.stringify(h)),
    passedThrough(5),
  );
  await page.goto("./");
  await expect(page.locator(".trail-stop")).toHaveCount(30);
  const steps = await page
    .locator(".trail-stop")
    .evaluateAll((nodes) => nodes.map((el) => el.id.slice("trin-".length)));
  for (const [width, height] of [
    [320, 568],
    [844, 390],
  ]) {
    await page.setViewportSize({ width, height });
    await page.goto("./#practice");
    await expect(page.locator(".practice-launcher .primary")).toBeInViewport({
      ratio: 0.99,
    });
    for (const id of steps) {
      await page.goto(`./#pas/path/${id}`);
      await expect(
        page.locator(".session-intro .primary"),
        `${id} on ${width} × ${height}`,
      ).toBeInViewport({ ratio: 0.99 });
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(width);
    }
  }
});

test("No headphones replaces supported rounds and duration choice persists", async ({
  page,
}) => {
  await page.goto("./");
  await expect(
    page.getByRole("checkbox", { name: /No headphones/ }),
  ).toHaveCount(0);
  await page
    .getByRole("button", { name: "Daily practice", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Make a little time." }),
  ).toBeVisible();
  await expect(page.locator(".trail-node")).toHaveCount(0);
  await expect(
    page.getByText("Headphones required for some rounds."),
  ).toBeVisible();
  await page.getByRole("button", { name: "5 min", exact: true }).click();
  await page.getByRole("checkbox", { name: /No headphones/ }).check();
  await expect(
    page.getByText("Headphones required for some rounds."),
  ).toHaveCount(0);
  const plan = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("pitch-story.daily.v4.55-67.false.5")!),
  );
  expect(plan.minutes).toBe(5);
  expect(plan.headphones).toBe(false);
  expect(plan.tasks.every((t: any) => !t.step.startsWith("support-"))).toBe(
    true,
  );
  await page.getByText("Your session mix").click();
  const rounds = page.locator(".practice-mix li span");
  await expect(rounds.first()).toHaveText("New lesson · 5 turns");
  await expect(rounds.filter({ hasText: "New lesson" })).toHaveCount(3);
  await expect(rounds.nth(3)).toContainText("Round 2");
  const planned = (await rounds.allTextContents()).reduce(
    (sum, text) => sum + Number(text.match(/(\d+) turns?$/)?.[1]),
    0,
  );
  expect(planned).toBe(plan.tasks.length);
  await page.reload();
  await expect(
    page.getByRole("button", { name: "5 min", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(
    page.getByRole("checkbox", { name: /No headphones/ }),
  ).toBeChecked();
  await page
    .getByRole("button", { name: "Start practice", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Start session", exact: true }),
  ).toBeEnabled();
  expect(
    await page.evaluate(
      () =>
        JSON.parse(localStorage.getItem("pitch-story.daily.v4.55-67.false.5")!)
          .id,
    ),
  ).toBe(plan.id);
});

test("By-ear practice shows results directly, keeps real scoring and earns its own path medal", async ({
  page,
}) => {
  test.setTimeout(100000);
  await sessionMic(
    page,
    "self-match-1",
    passedThrough(0)
      .filter((a) => a.exerciseId === "match")
      .slice(-20)
      .map((a) => a.notes),
  );
  await page.addInitScript(
    (h) => localStorage.setItem("klang.history.v1", JSON.stringify(h)),
    passedThrough(0),
  );
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("./#sti");
  await page.locator("#trin-self-match-1 .trail-node").click();
  await page.getByRole("button", { name: "Open lesson" }).click();
  const start = page.getByRole("button", {
    name: "Start session",
    exact: true,
  });
  await expect(start).toBeEnabled();
  await expect(
    page.getByRole("checkbox", { name: /Hide pitch display/ }),
  ).toHaveCount(0);
  await start.click();
  await expect(page.locator("[data-phase=singing]")).toBeVisible({
    timeout: 15000,
  });
  await page.waitForTimeout(800);
  await expect(page.getByRole("img", { name: /^Rhythm lane/ })).toBeVisible();
  await expect(page.locator(".voice-trail")).toHaveAttribute("d", "");
  await expect(
    page.locator(".voice-dot, .lane-note text, .pitch-lane .axis-label"),
  ).toHaveCount(0);
  await expect(page.locator(".pitch-lane.on-pitch")).toHaveCount(0);
  await page.screenshot({ path: `${screens}/12-uden-pitchvisning.png` });
  await expect(page.getByRole("heading", { name: "Nicely sung." })).toBeVisible(
    { timeout: 75000 },
  );
  await expect(
    page.getByRole("heading", { name: "How close were you to the notes?" }),
  ).toHaveCount(0);
  await expect(
    page.locator(".session-results > div > [data-art-source]").first(),
  ).toHaveCSS("width", "28px");
  await expect(
    page.locator(".session-results > div > [data-art-source]").first(),
  ).toHaveCSS("height", "28px");
  await page.screenshot({
    path: `${screens}/by-ear-result.png`,
    animations: "disabled",
  });
  const history = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("klang.history.v1")!).filter(
      (a: any) => a.practice?.curriculum?.step === "self-match-1",
    ),
  );
  expect(history).toHaveLength(5);
  for (const a of history) {
    expect(a.metrics.score).toBeGreaterThanOrEqual(95);
    expect(a.metrics.coverage).toBeGreaterThanOrEqual(0.95);
    expect(a.visualFeedback).toBe("after");
    expect(a.key).toContain(":no-visual");
    expect(a.exerciseId).toBe("match");
    expect(a.practice.curriculum.step).toBe("self-match-1");
  }
  expect(await page.evaluate(() => (window as any).micCalls)).toBe(1);
  await page
    .getByRole("button", { name: "Back to the path", exact: true })
    .click();
  await expect(
    page.locator("#trin-self-match-1 .trail-node"),
  ).toHaveAccessibleName(/gold medal/);
  await expect(page.locator("#trin-match-1 .trail-node")).toHaveAccessibleName(
    /bronze medal/,
  );
  await page.locator("#trin-self-match-1 .trail-node").click();
  await page.getByRole("button", { name: "Scores & measurements" }).click();
  await expect(
    page.getByRole("combobox", { name: "Exercise", exact: true }),
  ).toHaveCount(0);
  await expect(page.locator("tbody tr")).toHaveCount(5);
  await expect(
    page.getByRole("combobox", { name: "Sequence", exact: true }),
  ).toContainText("without pitch display");
});

test("one start runs five real captures, saves each, shares path credit and replays voice and reference separately", async ({
  page,
  context,
}) => {
  test.setTimeout(80000);
  const targets = await sessionMic(page, "match-1");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("./#pas/free/match");
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await context.setOffline(true);
  await page.screenshot({
    path: `${screens}/05-start.png`,
    animations: "disabled",
  });
  await page
    .getByRole("button", { name: "Start session", exact: true })
    .click();
  await expect(page.locator("[data-phase=reference]")).toBeVisible({
    timeout: 10000,
  });
  await page.screenshot({
    path: `${screens}/06-lyt.png`,
    animations: "disabled",
  });
  await expect(page.locator("[data-phase=singing]")).toBeVisible({
    timeout: 8000,
  });
  await expect(
    page.getByRole("progressbar", { name: "Time on target" }),
  ).toHaveAttribute("aria-valuenow", "100", { timeout: 3000 });
  await expect(page.getByText("1 second matched!")).toBeVisible();
  await page.screenshot({
    path: `${screens}/07-syng-en-tone.png`,
    animations: "disabled",
  });
  // Block main-thread delivery late in the first note: no worklet frames may disappear.
  await page.evaluate(() => {
    const until = performance.now() + 650;
    while (performance.now() < until) {}
  });
  await expect
    .poll(
      () =>
        page.evaluate(
          () =>
            JSON.parse(localStorage.getItem("klang.history.v1") || "[]").length,
        ),
      { timeout: 8000 },
    )
    .toBe(1);
  await expect(
    page.getByRole("heading", { name: "You found it!" }),
  ).toBeVisible({ timeout: 55000 });
  const history = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("klang.history.v1")!),
  );
  await expect(page.locator(".path-gains")).toContainText("Chapter 2 unlocked");
  await expect(page.locator(".path-gains")).toContainText("gold");
  expect(history).toHaveLength(5);
  expect(new Set(history.map((a: any) => a.notes)).size).toBe(5);
  for (const a of history) {
    expect(a.metrics.score).toBeGreaterThanOrEqual(95);
    expect(a.metrics.coverage).toBeGreaterThanOrEqual(0.95);
    expect(a.practice.curriculum.source).toBe("free");
    expect(a.evidence.take.notes[0].matchedSeconds).toBeGreaterThanOrEqual(
      2.85,
    );
  }
  expect(await page.evaluate(() => (window as any).micCalls)).toBe(1);
  expect(await page.evaluate(() => (window as any).stoppedTracks)).toBe(1);
  await page.screenshot({
    path: `${screens}/08-resultat.png`,
    animations: "disabled",
  });
  await page.evaluate(() => {
    const original = AudioContext.prototype.createBufferSource;
    AudioContext.prototype.createBufferSource = function () {
      const source = original.call(this);
      (window as any).replayed = source;
      return source;
    };
  });
  await page
    .getByRole("button", { name: "Hear attempt 1", exact: true })
    .click();
  await expect
    .poll(() => page.evaluate(() => (window as any).replayed?.buffer?.duration))
    .toBe(3);
  await page
    .getByRole("button", { name: "Hear reference 1", exact: true })
    .click();
  await expect(
    page
      .locator(".session-results > div")
      .first()
      .getByRole("button", { name: "Stop playback" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Hear attempt 1", exact: true }),
  ).toBeEnabled();
  await page.getByRole("button", { name: "Stop playback" }).click();
  await page.getByRole("button", { name: "Next · Intervals 1" }).click();
  await expect(
    page.getByRole("heading", { name: "Intervals · level 1" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Exit session" }).click();
  await expect(page.locator("#trin-interval-1 .trail-node")).toHaveAttribute(
    "aria-current",
    "step",
  );
  await expect(
    page.getByRole("button", {
      name: /Match pitch · level 1, gold medal/,
      exact: true,
    }),
  ).toBeVisible();
  expect(targets.length).toBe(5);
});

test("melody, interval and supported screens use the full lane; pause never saves unfinished singing", async ({
  page,
}) => {
  test.setTimeout(65000);
  await sessionMic(page, "melody-2");
  await page.setViewportSize({ width: 390, height: 844 });
  for (const [id, file, stepId] of [
    ["melody", "09-melodi", "melody-2"],
    ["small", "10-interval", "interval-1"],
    ["guided-three", "11-med-klaver", "support-3"],
  ]) {
    await page.goto(`./#pas/free/${id}`);
    await page.evaluate(
      (targets) => {
        (window as any).targetSequences = targets;
      },
      stepRound(stepById(stepId)!, range, [], () => 0.999999),
    );
    if (id.startsWith("guided"))
      await expect(page.getByText(/Headphones required/)).toBeVisible();
    await page
      .getByRole("button", { name: "Start session", exact: true })
      .click();
    await expect(page.locator("[data-phase=singing]")).toBeVisible({
      timeout: 12000,
    });
    await page.waitForTimeout(750);
    await page.screenshot({
      path: `${screens}/${file}.png`,
      animations: "disabled",
    });
    await page.getByRole("button", { name: "Pause", exact: true }).click();
    await expect(
      page.getByRole("button", { name: "Resume session", exact: true }),
    ).toBeVisible();
    expect(
      await page.evaluate(
        () =>
          JSON.parse(localStorage.getItem("klang.history.v1") || "[]").length,
      ),
    ).toBe(0);
  }
});

test("continuous session uses capture-route Bluetooth output delay and separate input compensation", async ({
  page,
}) => {
  test.setTimeout(25000);
  await sessionMic(page, "match-1");
  await page.addInitScript(() => {
    localStorage.setItem(
      "klang.sync.v1",
      JSON.stringify({
        id: "bluetooth-test",
        enabled: true,
        playbackMs: 950,
        captureOutputMs: 250,
        inputMs: 150,
        inputMeasured: true,
        savedAt: new Date().toISOString(),
      }),
    );
    const state = window as any;
    state.playStarts = [];
    const original = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (
      ...args: Parameters<typeof original>
    ) {
      state.playStarts.push(args[0]);
      return original.apply(this, args);
    };
    const Native = window.AudioWorkletNode;
    window.AudioWorkletNode = class extends Native {
      constructor(
        context: BaseAudioContext,
        name: string,
        options?: AudioWorkletNodeOptions,
      ) {
        super(context, name, options);
        state.captureRate = context.sampleRate;
      }
    };
  });
  await page.goto("./#pas/free/match");
  await page
    .getByRole("button", { name: "Start session", exact: true })
    .click();
  await expect(page.locator("[data-phase=reference]")).toBeVisible({
    timeout: 8000,
  });
  const timing = await page.evaluate(() => {
    const s = window as any;
    return s.captureWindows[0].startFrame / s.captureRate - s.playStarts[0];
  });
  expect(Math.abs(timing - (3 + 1.5 + 0.25 + 0.15))).toBeLessThan(0.001);
  await expect
    .poll(
      () =>
        page.evaluate(
          () =>
            JSON.parse(localStorage.getItem("klang.history.v1") || "[]").length,
        ),
      { timeout: 10000 },
    )
    .toBe(1);
  const first = await page.evaluate(
    () => JSON.parse(localStorage.getItem("klang.history.v1")!)[0],
  );
  expect(first.metrics.score).toBeGreaterThanOrEqual(95);
  expect(first.sync.id).toBe("bluetooth-test");
  await page.getByRole("button", { name: "Pause", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Resume session", exact: true }),
  ).toBeVisible();
  expect(await page.evaluate(() => (window as any).stoppedTracks)).toBe(1);
});

test("daily credit opens the next chapter and the same plan resumes offline", async ({
  page,
  context,
}) => {
  test.setTimeout(40000);
  await sessionMic(page, "match-1");
  await page.goto("./");
  const history = [fixtureAttempt("match-1", "C4", 15)];
  await page.evaluate(
    (h) => localStorage.setItem("klang.history.v1", JSON.stringify(h)),
    history,
  );
  await page.reload();
  await expect(
    page.locator("#trin-interval-1 .trail-node"),
  ).toHaveAccessibleName(/locked/);
  await page
    .getByRole("button", { name: "Daily practice", exact: true })
    .click();
  await page.getByRole("button", { name: "5 min", exact: true }).click();
  await page.getByRole("checkbox", { name: /No headphones/ }).check();
  const plan = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("pitch-story.daily.v4.55-67.false.5")!),
  );
  expect(plan.tasks[0].step).toBe("match-1");
  await page.evaluate(
    (targets) => {
      (window as any).targetSequences = targets;
    },
    plan.tasks.map((t: any) => t.targets),
  );
  await page
    .getByRole("button", { name: "Start practice", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Start session", exact: true })
    .click();
  await expect
    .poll(
      () =>
        page.evaluate(
          () => JSON.parse(localStorage.getItem("klang.history.v1")!).length,
        ),
      { timeout: 15000 },
    )
    .toBe(history.length + 1);
  await page.getByRole("button", { name: "Pause", exact: true }).click();
  await page.getByRole("button", { name: "Exit session" }).click();
  await expect(page.locator("#trin-match-1 .trail-node")).toHaveAccessibleName(
    /bronze medal/,
  );
  await expect(
    page.locator("#trin-interval-1 .trail-node"),
  ).not.toHaveAccessibleName(/locked/);
  await page
    .getByRole("button", { name: "Daily practice", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Continue practice", exact: true }),
  ).toBeVisible();
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await context.setOffline(true);
  await page.reload();
  const resumed = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("pitch-story.daily.v4.55-67.false.5")!),
  );
  expect(resumed).toEqual(plan);
  await page.getByText("Your session mix").click();
  await expect(page.locator(".practice-mix li span").first()).toHaveText(
    "Keep practising · 1 of 5 turns complete",
  );
  await page
    .getByRole("button", { name: "Continue practice", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Resume session", exact: true }),
  ).toBeVisible();
  const saved = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("klang.history.v1")!).at(-1),
  );
  expect(saved.practice.curriculum.source).toBe("daily");
  expect(saved.practice.curriculum.task).toBe(plan.tasks[0].id);
});

test("voice monitoring is discoverable before practice and from the Settings shortcut", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("./#pas/free/match");
  const entry = page.getByText("Voice monitoring · Off", { exact: true });
  await expect(entry).toBeVisible();
  await entry.click();
  const toggle = page.getByRole("button", {
    name: "Voice monitoring",
    exact: true,
  });
  await expect(toggle).toBeDisabled();
  await page.getByRole("checkbox", { name: "I’m wearing headphones" }).check();
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
  await expect(
    page.getByText("Voice monitoring · On", { exact: true }),
  ).toBeVisible();
  await page.goto("./#indstillinger");
  await page
    .getByRole("button", {
      name: "Voice monitoring · Hear yourself in headphones",
      exact: true,
    })
    .click();
  await expect(
    page.getByRole("heading", { name: "Hear your own voice" }),
  ).toBeInViewport();
});
