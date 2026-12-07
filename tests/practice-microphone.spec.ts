import { test, expect } from "@playwright/test";
import { synthesizeMic } from "./helpers";
import { EXERCISES, midiToHz } from "../src/core/exercises";
import { makePracticeRound } from "../src/core/practice";

test("new practice is default; retry keeps notes, next varies, and both history views work offline", async ({
  page,
  context,
}) => {
  test.setTimeout(60000);
  const targets = makePracticeRound(
    EXERCISES[0],
    { low: 55, high: 67 },
    [],
    () => 0.999999,
  );
  await synthesizeMic(page, [
    midiToHz(targets[0][0].midi),
    midiToHz(targets[0][0].midi),
    midiToHz(targets[1][0].midi),
  ]);
  await page.addInitScript(() => {
    Math.random = () => 0.999999;
  });
  await page.goto("./#oevelser");
  await expect(
    page.getByRole("combobox", { name: "Træningsform", exact: true }),
  ).toHaveValue("varied");
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await context.setOffline(true);
  await page
    .getByRole("button", { name: "Vælg Find en tone", exact: true })
    .click();
  const original = await page.locator(".lane-note text").allTextContents();
  for (let i = 0; i < 3; i++) {
    await page
      .getByRole("button", { name: "Afspil reference", exact: true })
      .click();
    await expect(
      page.getByRole("button", { name: "Syng nu", exact: true }),
    ).toBeVisible({ timeout: 8000 });
    await page.getByRole("button", { name: "Syng nu", exact: true }).click();
    await expect(page.locator(".result")).toBeVisible({ timeout: 12000 });
    expect(
      Number(await page.locator(".score-value strong").textContent()),
    ).toBeGreaterThanOrEqual(95);
    if (i === 0) {
      await page
        .getByRole("button", { name: "Prøv igen", exact: true })
        .click();
      expect(await page.locator(".lane-note text").allTextContents()).toEqual(
        original,
      );
    } else if (i === 1) {
      await page
        .getByRole("button", { name: "Næste forløb", exact: true })
        .click();
      expect(
        await page.locator(".lane-note text").allTextContents(),
      ).not.toEqual(original);
    }
  }
  const saved = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("klang.history.v1")!),
  );
  expect(saved).toHaveLength(3);
  expect(saved[0].key).toBe(saved[1].key);
  expect(saved[0].key).not.toBe(saved[2].key);
  expect(
    saved.every(
      (a: { practice: { mode: string } }) => a.practice.mode === "varied",
    ),
  ).toBe(true);
  await page
    .getByRole("button", { name: "Se din udvikling", exact: true })
    .click();
  await expect(page.locator("tbody tr")).toHaveCount(3);
  await expect(page.getByText(/opgaverne er ikke lige svære/)).toBeVisible();
  await page
    .getByRole("combobox", { name: "Toneforløb", exact: true })
    .selectOption(saved[0].key);
  await expect(page.locator("tbody tr")).toHaveCount(2);
  await page.getByRole("link", { name: "Øvelser", exact: true }).click();
  await page
    .getByRole("combobox", { name: "Træningsform", exact: true })
    .selectOption("fixed");
  await page.reload();
  await expect(
    page.getByRole("combobox", { name: "Træningsform", exact: true }),
  ).toHaveValue("fixed");
});

test("microphone check shows actual input and stops automatically, on exit and when backgrounded", async ({
  page,
}) => {
  test.setTimeout(40000);
  await synthesizeMic(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("./#indstillinger");
  await page
    .getByRole("button", { name: "Test mikrofon", exact: true })
    .click();
  await expect(
    page.getByText("Mikrofon: Testmikrofon", { exact: true }),
  ).toBeVisible();
  await expect(page.getByText(/Der kommer lyd ind/)).toBeVisible();
  await expect(page.getByRole("meter")).not.toHaveAttribute("value", "0");
  await page.locator(".microphone-guide summary").click();
  await page
    .locator(".microphone-card")
    .screenshot({ path: "test-results/microphone-mobile.png" });
  await expect(
    page.getByText("Testen er afsluttet. Mikrofonen er slukket."),
  ).toBeVisible({ timeout: 15000 });
  await expect
    .poll(() =>
      page.evaluate(
        () => (window as unknown as { stoppedTracks: number }).stoppedTracks,
      ),
    )
    .toBe(1);
  await expect(page.locator(".microphone-status")).toHaveCount(0);
  await page
    .getByRole("button", { name: "Test mikrofon", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Stop mikrofontest", exact: true }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Øvelser", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Find tonen.", exact: true }),
  ).toBeVisible();
  await expect
    .poll(() =>
      page.evaluate(
        () => (window as unknown as { stoppedTracks: number }).stoppedTracks,
      ),
    )
    .toBe(2);
  await page.getByRole("link", { name: "Indstillinger", exact: true }).click();
  await page
    .getByRole("button", { name: "Test mikrofon", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Stop mikrofontest", exact: true }),
  ).toBeVisible();
  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", {
      configurable: true,
      value: true,
    });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await expect(
    page.getByRole("button", { name: "Test mikrofon", exact: true }),
  ).toBeVisible();
  await expect
    .poll(() =>
      page.evaluate(
        () => (window as unknown as { stoppedTracks: number }).stoppedTracks,
      ),
    )
    .toBe(3);
  expect(
    await page.evaluate(() => localStorage.getItem("klang.history.v1")),
  ).toBeNull();
});

test("microphone test recovers from denial and releases a late permission grant after cancellation", async ({
  page,
}) => {
  await synthesizeMic(page);
  await page.goto("./#indstillinger");
  await page.evaluate(() => {
    const original = navigator.mediaDevices.getUserMedia.bind(
      navigator.mediaDevices,
    );
    let count = 0;
    Object.defineProperty(navigator.mediaDevices, "getUserMedia", {
      value: async () => {
        if (count++ === 0) throw new DOMException("denied", "NotAllowedError");
        await new Promise<void>((resolve) => {
          (
            window as unknown as { grantMicrophone: () => void }
          ).grantMicrophone = resolve;
        });
        return original({ audio: true });
      },
    });
  });
  await page
    .getByRole("button", { name: "Test mikrofon", exact: true })
    .click();
  await expect(page.locator(".microphone-card [role=alert]")).toBeVisible();
  await page
    .getByRole("button", { name: "Test mikrofon", exact: true })
    .click();
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          typeof (window as unknown as { grantMicrophone?: () => void })
            .grantMicrophone,
      ),
    )
    .toBe("function");
  await page
    .getByRole("button", { name: "Annullér mikrofontest", exact: true })
    .click();
  await page.evaluate(() =>
    (window as unknown as { grantMicrophone: () => void }).grantMicrophone(),
  );
  await expect
    .poll(() =>
      page.evaluate(
        () => (window as unknown as { stoppedTracks: number }).stoppedTracks,
      ),
    )
    .toBe(1);
  await expect(
    page.getByRole("button", { name: "Test mikrofon", exact: true }),
  ).toBeVisible();
  await expect(page.locator(".microphone-status")).toHaveCount(0);
});
