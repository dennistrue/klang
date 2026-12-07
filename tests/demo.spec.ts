import { test, expect } from "@playwright/test";
import type { Page } from "@playwright/test";
import { demoHistory } from "../src/core/demo";

async function isolateDemo(page: Page) {
  await page.addInitScript(
    (attempt) => {
      localStorage.setItem("klang.history.v1", JSON.stringify([attempt]));
      localStorage.setItem(
        "klang.range.v1",
        JSON.stringify({ low: 60, high: 72 }),
      );
      localStorage.setItem("klang.volume.v1", "0.6");
      const state = window as unknown as {
        micRequests: number;
        writes: number;
        demoContexts: AudioContext[];
      };
      state.micRequests = 0;
      state.writes = 0;
      state.demoContexts = [];
      Object.defineProperty(navigator.mediaDevices, "getUserMedia", {
        value: async () => {
          state.micRequests++;
          throw new DOMException(
            "Demo must not request microphone",
            "NotAllowedError",
          );
        },
      });
      for (const method of ["setItem", "removeItem", "clear"] as const)
        Storage.prototype[method] = (() => {
          state.writes++;
          throw Error("Demo must not write storage");
        }) as (typeof Storage.prototype)[typeof method];
      const Audio = window.AudioContext;
      window.AudioContext = class extends Audio {
        constructor(options?: AudioContextOptions) {
          super(options);
          state.demoContexts.push(this);
        }
      };
    },
    { ...demoHistory()[0], id: "existing-user-result" },
  );
}
async function intact(page: Page) {
  expect(
    await page.evaluate(
      () => (window as unknown as { micRequests: number }).micRequests,
    ),
  ).toBe(0);
  expect(
    await page.evaluate(() => (window as unknown as { writes: number }).writes),
  ).toBe(0);
  expect(
    await page.evaluate(
      () => JSON.parse(localStorage.getItem("klang.history.v1")!)[0].id,
    ),
  ).toBe("existing-user-result");
  expect(
    await page.evaluate(() =>
      JSON.parse(localStorage.getItem("klang.range.v1")!),
    ),
  ).toEqual({ low: 60, high: 72 });
}

test("one click tours every feature automatically without a microphone or changing user data", async ({
  page,
}) => {
  test.setTimeout(80000);
  await isolateDemo(page);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("./");
  await page.getByRole("link", { name: /Se Klang i aktion/ }).click();
  await expect(
    page.getByRole("heading", { name: "Se Klang i aktion." }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Start demo", exact: true }).click();
  for (const stage of [1, 2, 3, 4, 5]) {
    await expect(page.locator(".demo-panel")).toHaveAttribute(
      "data-stage",
      String(stage),
      { timeout: 14000 },
    );
    if (stage === 2) {
      await expect(page.locator(".voice-trail")).not.toHaveAttribute("d", "", {
        timeout: 5000,
      });
      const lane = await page.locator(".pitch-lane svg").boundingBox();
      expect(lane!.y + lane!.height).toBeLessThanOrEqual(844);
      await page.screenshot({
        path: "test-results/demo-pitch-mobile.png",
        fullPage: true,
        animations: "disabled",
      });
    }
    if (stage === 3) {
      await expect(page.locator(".score-ring strong")).toHaveText(/\d+/);
      await expect(page.locator("audio")).toHaveAttribute("src", /^blob:/);
    }
  }
  await expect(page.getByRole("button", { name: "Se demo igen" })).toBeVisible({
    timeout: 14000,
  });
  await expect(page.locator("tbody tr")).toHaveCount(12);
  await page.getByRole("button", { name: "Præcision", exact: true }).click();
  await expect(
    page.getByRole("img", { name: "Præcision over 12 forsøg" }),
  ).toBeVisible();
  await intact(page);
  expect(errors).toEqual([]);
  await page.getByRole("link", { name: "Afslut demo" }).click();
  await expect(page.locator(".exercise-option")).toHaveCount(12);
  expect(
    await page.evaluate(() =>
      (
        window as unknown as { demoContexts: AudioContext[] }
      ).demoContexts.every((c) => c.state === "closed"),
    ),
  ).toBe(true);
});

test("demo pauses, replays, changes scenarios and runs offline at mobile widths", async ({
  page,
  context,
}) => {
  test.setTimeout(45000);
  await isolateDemo(page);
  await page.goto("./#demo");
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await context.setOffline(true);
  await page.reload();
  await page.getByRole("button", { name: "Reference", exact: false }).click();
  await expect
    .poll(async () =>
      Number(
        await page
          .getByRole("progressbar", { name: "Kapitlets forløb" })
          .getAttribute("aria-valuenow"),
      ),
    )
    .toBeGreaterThan(10);
  await page.getByRole("button", { name: "Pause demo" }).click();
  const position = await page
    .getByRole("progressbar", { name: "Kapitlets forløb" })
    .getAttribute("aria-valuenow");
  await page.waitForTimeout(500);
  expect(
    await page
      .getByRole("progressbar", { name: "Kapitlets forløb" })
      .getAttribute("aria-valuenow"),
  ).toBe(position);
  await page.getByRole("button", { name: "Fortsæt demo" }).click();
  await expect
    .poll(async () =>
      Number(
        await page
          .getByRole("progressbar", { name: "Kapitlets forløb" })
          .getAttribute("aria-valuenow"),
      ),
    )
    .toBeGreaterThan(Number(position));
  await page.getByRole("button", { name: "Slå demolyden fra" }).click();
  await page.getByRole("button", { name: "Resultat", exact: false }).click();
  await page
    .locator("audio")
    .evaluate(async (audio: HTMLAudioElement) => audio.play());
  await expect(
    page.getByRole("button", { name: "Fortsæt demo" }),
  ).toBeVisible();
  expect(
    await page.locator("audio").evaluate((a: HTMLAudioElement) => a.muted),
  ).toBe(true);
  await expect
    .poll(() =>
      page.locator("audio").evaluate((a: HTMLAudioElement) => a.currentTime),
    )
    .toBeGreaterThan(0.1);
  await page
    .getByText("Udforsk andre øvelser og stemmer", { exact: true })
    .click();
  await page
    .getByRole("combobox", { name: "Øvelse i demoen", exact: true })
    .selectOption("hold");
  await expect(
    page
      .getByRole("combobox", { name: "Toneforløb i demoen" })
      .locator("option"),
  ).toHaveCount(5);
  await page
    .getByRole("combobox", { name: "Toneforløb i demoen" })
    .selectOption("4");
  await page
    .getByRole("combobox", { name: "Simuleret sang" })
    .selectOption("clean");
  await page.getByRole("button", { name: "Resultat", exact: false }).click();
  expect(
    Number(await page.locator(".score-ring strong").textContent()),
  ).toBeGreaterThan(95);
  await page
    .getByRole("combobox", { name: "Simuleret sang" })
    .selectOption("flat");
  await page.getByRole("button", { name: "Resultat", exact: false }).click();
  expect(
    Number(await page.locator(".score-ring strong").textContent()),
  ).toBeLessThan(65);
  await page.getByRole("button", { name: "Pause demo" }).click();
  for (const width of [320, 390, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({
    path: "test-results/demo-result-mobile.png",
    fullPage: true,
    animations: "disabled",
  });
  await intact(page);
});

test("demo recovers from missing piano audio and cancels pending sound on exit", async ({
  browser,
}) => {
  const context = await browser.newContext({ serviceWorkers: "block" }),
    page = await context.newPage();
  await isolateDemo(page);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.route("**/audio/piano/*.mp3", (route) =>
    route.fulfill({ status: 503, body: "Unavailable" }),
  );
  await page.goto(test.info().project.use.baseURL + "#demo");
  await page.getByRole("button", { name: "Start demo" }).click();
  await expect(page.getByRole("alert")).toContainText(
    "Klavertonerne kunne ikke indlæses",
  );
  await page.unroute("**/audio/piano/*.mp3");
  let release!: () => void, requested!: () => void;
  const gate = new Promise<void>((resolve) => {
      release = resolve;
    }),
    seen = new Promise<void>((resolve) => {
      requested = resolve;
    });
  await page.route("**/audio/piano/*.mp3", async (route) => {
    requested();
    await gate;
    await route.continue();
  });
  await page.getByRole("button", { name: "Start demo" }).click();
  await seen;
  await page.getByRole("link", { name: "Afslut demo" }).click();
  const response = page.waitForResponse((r) => r.url().endsWith(".mp3"));
  release();
  await response;
  await page.waitForTimeout(300);
  expect(
    await page.evaluate(() =>
      (
        window as unknown as { demoContexts: AudioContext[] }
      ).demoContexts.every((c) => c.state === "closed"),
    ),
  ).toBe(true);
  await intact(page);
  expect(errors).toEqual([]);
  await context.close();
});
