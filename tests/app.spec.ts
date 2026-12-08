import { test, expect } from "@playwright/test";
import type { Page } from "@playwright/test";
import { synthesizeMic, fixedRoundOrder } from "./helpers";
test.beforeEach(async ({ page }) => fixedRoundOrder(page));
async function choose(page: Page, title = "Find a note") {
  await page.goto("./#oevelser");
  // Existing lesson URLs retain compatibility for saved bookmarks and audio regressions.
  const ids: Record<string, string> = {
    "Find a note": "match",
    "Hold steady": "hold",
    "Hit the note directly": "attack",
    "A little melody": "melody",
  };
  await page.goto(`./#oevelse/${ids[title]}`);
}
async function listen(page: Page) {
  await page
    .getByRole("button", { name: "Play reference", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Now it’s your turn" }),
  ).toBeVisible({ timeout: 8000 });
}
async function assertFits(page: Page) {
  await page.evaluate(() => document.fonts.ready);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
}
test("exercise menu, dedicated lesson and persistent register at mobile sizes", async ({
  page,
}) => {
  await page.goto("./#oevelser");
  await expect(
    page.getByRole("heading", { name: "Make it your own." }),
  ).toBeVisible();
  await expect(page.locator(".exercise-option")).toHaveCount(12);
  await expect(
    page.getByRole("link", { name: /Se Klang i aktion/ }),
  ).toHaveCount(0);
  await page.goto("./#demo");
  await expect(
    page.getByRole("heading", { name: "Make it your own.", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Start demo", exact: true }),
  ).toHaveCount(0);
  for (const width of [1440, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 844 });
    await assertFits(page);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({
    path: "test-results/menu-mobile.png",
    fullPage: true,
    animations: "disabled",
  });
  await page
    .getByRole("button", { name: "Choose A little melody", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Melodies · level 2" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Start session", exact: true }),
  ).toBeVisible();
  await expect(page.getByRole("navigation")).toHaveCount(0);
  await page.getByRole("button", { name: "Exit session" }).click();
  await page.locator(".mobile-header .range-chip").click();
  await page.getByRole("button", { name: /High C4–C5/ }).click();
  await page.reload();
  await expect(
    page.getByRole("button", { name: /High C4–C5/ }),
  ).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("link", { name: "Exercises", exact: true }).click();
  await expect(page.locator(".mobile-header .range-chip")).toContainText(
    "C4–C5",
  );
});
test("legacy lesson URLs retain real audio scoring and replay", async ({
  page,
}) => {
  test.setTimeout(45000);
  await page.setViewportSize({ width: 390, height: 844 });
  await synthesizeMic(page);
  await choose(page);
  await page.screenshot({
    path: "test-results/listen-mobile.png",
    fullPage: true,
    animations: "disabled",
  });
  await expect(page.getByRole("button", { name: "Sing now" })).toHaveCount(0);
  await listen(page);
  await page.screenshot({
    path: "test-results/ready-mobile.png",
    fullPage: true,
    animations: "disabled",
  });
  await expect(
    page.getByRole("button", { name: "Play reference" }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "Sing now", exact: true }).click();
  await expect(page.locator(".countdown")).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Let your voice find the note" }),
  ).toBeVisible({ timeout: 6000 });
  // Capturing the live screen can stall the renderer and create missing audio bins.
  // Capture the result after timing-sensitive pitch collection has finished instead.
  await expect(page.locator(".result")).toBeVisible({ timeout: 10000 });
  expect(
    Number(await page.locator(".score-value strong").textContent()),
  ).toBeGreaterThanOrEqual(95);
  await page.screenshot({
    path: "test-results/result-mobile.png",
    fullPage: true,
    animations: "disabled",
  });
  await expect(page.locator(".result-metrics")).not.toBeVisible();
  await page.locator(".attempt-detail > summary").click();
  await expect(page.locator(".result-metrics")).toBeVisible();
  await expect(page.locator(".result-metrics")).toContainText("Coverage");
  await page.locator(".attempt-detail > summary").click();
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(
    page.getByRole("heading", { name: "Listen to the note" }),
  ).toBeVisible();
  await expect(page.locator(".result")).toHaveCount(0);
  await listen(page);
  await page.getByRole("button", { name: "Sing now", exact: true }).click();
  await expect(page.locator(".result")).toBeVisible({ timeout: 10000 });
  await expect(page.locator(".result-badge")).toContainText(
    /since last time|best score/,
  );
  await page.getByRole("button", { name: "Next sequence" }).click();
  await expect(page.locator(".lesson-meta")).toContainText("Sequence 2 of 5");
  await expect(
    page.getByRole("heading", { name: "Listen to the note" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Exit exercise" }).click();
  await page.getByRole("link", { name: "Progress", exact: true }).click();
  await page
    .getByRole("combobox", { name: "Exercise", exact: true })
    .selectOption("match");
  await expect(page.locator("tbody tr")).toHaveCount(2);
});
test("microphone rejection stays recoverable", async ({ page }) => {
  await page.addInitScript(() =>
    Object.defineProperty(navigator.mediaDevices, "getUserMedia", {
      value: async () => {
        throw new DOMException("Denied", "NotAllowedError");
      },
    }),
  );
  await choose(page);
  await listen(page);
  await page.getByRole("button", { name: "Sing now", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText(
    "Microphone access is blocked",
  );
  await expect(
    page.getByRole("button", { name: "Play reference" }),
  ).toBeEnabled();
  expect(
    await page.evaluate(() => localStorage.getItem("klang.history.v1")),
  ).toBeNull();
});
test("stop and browser back release the microphone without saving incomplete attempts", async ({
  page,
}) => {
  await synthesizeMic(page);
  await choose(page);
  await listen(page);
  await page.getByRole("button", { name: "Sing now", exact: true }).click();
  await expect(page.locator(".countdown")).toBeVisible();
  await page.getByRole("button", { name: "Stop attempt" }).click();
  await expect(
    page.getByRole("heading", { name: "Listen to the note" }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => (window as unknown as { stoppedTracks: number }).stoppedTracks,
    ),
  ).toBe(1);
  await listen(page);
  await page.getByRole("button", { name: "Sing now", exact: true }).click();
  await expect(page.locator(".countdown")).toBeVisible();
  await page.goBack();
  await expect(page.locator(".exercise-option")).toHaveCount(12);
  await expect
    .poll(() =>
      page.evaluate(
        () => (window as unknown as { stoppedTracks: number }).stoppedTracks,
      ),
    )
    .toBe(2);
  expect(
    await page.evaluate(() => localStorage.getItem("klang.history.v1")),
  ).toBeNull();
  await page.goForward();
  await expect(
    page.getByRole("heading", { name: "Listen to the note" }),
  ).toBeVisible();
});
test("reference replay returns through the listening screen before singing", async ({
  page,
}) => {
  await choose(page);
  await listen(page);
  await page.getByRole("button", { name: "Listen again" }).click();
  await expect(
    page.getByRole("heading", { name: "Listen to the note" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Stop playback" }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Now it’s your turn" }),
  ).toBeVisible({ timeout: 6000 });
  expect(
    await page.evaluate(() => localStorage.getItem("klang.history.v1")),
  ).toBeNull();
});
test("previous V1 history remains visible and changing register does not overwrite it", async ({
  page,
}) => {
  const attempt = {
    id: "legacy",
    date: "2026-12-06T12:00:00Z",
    exerciseId: "match",
    key: "v1:match:61/3",
    notes: "C♯4",
    version: 1,
    metrics: {
      score: 82,
      accuracy: 82,
      stability: 82,
      onset: 82,
      accuracyCents: 14,
      stabilityCents: 9,
      onsetCents: 12,
      coverage: 1,
    },
  };
  await page.goto("./#oevelser");
  await page.evaluate(
    (a) => localStorage.setItem("klang.history.v1", JSON.stringify([a])),
    attempt,
  );
  await page.reload();
  await page.getByRole("link", { name: "Progress", exact: true }).click();
  await expect(page.locator("tbody tr")).toHaveCount(1);
  await expect(page.locator("tbody")).toContainText("82");
  await page.getByRole("button", { name: "Accuracy", exact: true }).click();
  await expect(
    page.getByRole("img", { name: "Accuracy over 1 attempts" }),
  ).toBeVisible();
  await page.goto("./#indstillinger");
  await page.getByRole("button", { name: /High C4–C5/ }).click();
  expect(
    await page.evaluate(() =>
      JSON.parse(localStorage.getItem("klang.history.v1")!),
    ),
  ).toEqual([attempt]);
  await page.reload();
  await page.getByRole("link", { name: "Progress", exact: true }).click();
  await expect(page.locator("tbody tr")).toHaveCount(1);
});
test("offline reload works on a lesson route and returns to menu", async ({
  page,
  context,
}) => {
  await choose(page, "A little melody");
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await context.setOffline(true);
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Listen to the notes" }),
  ).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("data-surface", "stage");
  await page.getByRole("button", { name: "Exit exercise" }).click();
  await expect(page.locator(".exercise-option")).toHaveCount(12);
  await expect(page.locator("html")).toHaveAttribute("data-surface", "paper");
  await page.getByRole("link", { name: "Today", exact: true }).click();
  // The new identity must also be available on a cold offline menu visit.
  const identity = await page.evaluate(async () => {
    const images = Array.from(
      document.querySelectorAll<HTMLImageElement>(
        ".pitch-story-mark, .story-illustration",
      ),
    );
    await Promise.all(images.map((image) => image.decode()));
    await document.fonts.load('650 32px "Fraunces Story"');
    await document.fonts.load('italic 750 30px "Fraunces Story"');
    return {
      images: images.map((image) => image.naturalWidth),
      font: document.fonts.check('650 32px "Fraunces Story"'),
    };
  });
  expect(identity.images).toContain(2172);
  expect(identity.images.every((width) => width > 0)).toBe(true);
  expect(identity.font).toBe(true);
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await page.getByRole("link", { name: "Path", exact: true }).click();
  await expect(
    page.locator(".story-world[data-art-source=imagegen]"),
  ).toHaveCount(3);
  await expect(
    page.locator(".trail-node .generated-skill[data-art-source=imagegen]"),
  ).toHaveCount(18);
  const trailAssets = await page.evaluate(async () => {
    const urls = new Set(
      Array.from(
        document.querySelectorAll(".story-world, .trail-node .generated-skill"),
      ).map(
        (node) =>
          getComputedStyle(node).backgroundImage.match(/url\("?([^"\)]+)/)?.[1],
      ),
    );
    return Promise.all(
      [...urls].map(async (url) => {
        const image = new Image();
        image.src = url!;
        await image.decode();
        return image.naturalWidth;
      }),
    );
  });
  expect(trailAssets).toHaveLength(2);
  expect(trailAssets.every((width) => width > 1000)).toBe(true);
  const manifest = await page.evaluate(async () => {
    const link = document.querySelector<HTMLLinkElement>("link[rel=manifest]")!;
    return fetch(link.href).then((r) => r.json());
  });
  expect(manifest.display).toBe("standalone");
  expect(manifest.short_name).toBe("Pitch Story");
  await expect(page).toHaveTitle("Pitch Story · Find your voice");
  const iconSizes = await page.evaluate(async () => {
    const manifestLink =
      document.querySelector<HTMLLinkElement>("link[rel=manifest]")!;
    const manifest = await fetch(manifestLink.href).then((r) => r.json());
    const apple = document.querySelector<HTMLLinkElement>(
      "link[rel=apple-touch-icon]",
    )!;
    return Promise.all(
      [
        ...manifest.icons.map(
          (icon: { src: string }) => new URL(icon.src, manifestLink.href).href,
        ),
        apple.href,
      ].map(async (src) => {
        const image = new Image();
        image.src = src;
        await image.decode();
        return [image.naturalWidth, image.naturalHeight];
      }),
    );
  });
  expect(iconSizes).toEqual([
    [192, 192],
    [512, 512],
    [180, 180],
  ]);
});
test("desktop layout and narrow lesson screens have no overflow or runtime errors", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.setViewportSize({ width: 1440, height: 1100 });
  await page.goto("./#oevelser");
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({
    path: "test-results/menu-desktop.png",
    fullPage: true,
    animations: "disabled",
  });
  await page.goto("./#oevelse/melody");
  for (const width of [1440, 390, 320]) {
    await page.setViewportSize({ width, height: 740 });
    await assertFits(page);
  }
  await page.getByRole("button", { name: "Exit exercise" }).click();
  await page.goto("./#indstillinger");
  await assertFits(page);
  expect(errors).toEqual([]);
});
