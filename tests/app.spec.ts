import { test, expect } from "@playwright/test";
async function synthesizeMic(
  page: import("@playwright/test").Page,
  hz = 277.18263,
) {
  await page.addInitScript(
    ({ hz }) => {
      Object.defineProperty(navigator.mediaDevices, "getUserMedia", {
        value: async () => {
          const context = new AudioContext(),
            osc = context.createOscillator(),
            gain = context.createGain(),
            destination = context.createMediaStreamDestination();
          osc.frequency.value = hz;
          gain.gain.value = 0.2;
          osc.connect(gain);
          gain.connect(destination);
          await context.resume();
          osc.start();
          destination.stream.getTracks().forEach((track) => {
            const original = track.stop.bind(track);
            track.stop = () => {
              original();
              osc.stop();
              void context.close();
            };
          });
          return destination.stream;
        },
      });
    },
    { hz },
  );
}
test("seven unlocked exercises and usable mobile layouts", async ({ page }) => {
  await page.goto("./");
  await expect(
    page.getByRole("heading", { name: "Find tonen. Styrk din stemme." }),
  ).toBeVisible();
  await expect(page.locator(".exercise-card")).toHaveCount(7);
  await page.evaluate(() => document.fonts.ready);
  for (const width of [1440, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 844 });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  }
  await page.getByRole("button", { name: /07.*En lille melodi/ }).click();
  await expect(page.locator(".exercise-title h2")).toHaveText(
    "En lille melodi",
  );
  await page.getByRole("button", { name: /Dit register/ }).click();
  await page.getByRole("button", { name: /Lyst C4–C5/ }).click();
  await page.getByRole("button", { name: "Klar til at synge" }).click();
  await page.reload();
  await expect(page.locator(".register-button")).toContainText("C4–C5");
  await page.screenshot({ path: "test-results/mobile.png", fullPage: true });
});
test("real audio pipeline: reference, countdown, synthetic mic, score, persisted history", async ({
  page,
}) => {
  await synthesizeMic(page);
  await page.goto("./");
  await page.getByRole("button", { name: "Afspil reference" }).click();
  await expect(page.getByRole("button", { name: /Syng nu/ })).toBeVisible({
    timeout: 6000,
  });
  await page.getByRole("button", { name: /Syng nu/ }).click();
  await expect(page.locator(".countdown")).toBeVisible();
  await expect(page.locator(".result")).toBeVisible({ timeout: 10000 });
  const score = Number(await page.locator(".score-ring strong").textContent());
  expect(score).toBeGreaterThanOrEqual(95);
  await page.getByRole("button", { name: "Udvikling", exact: true }).click();
  await expect(page.locator("tbody tr")).toHaveCount(1);
  await page.reload();
  await page.getByRole("button", { name: "Udvikling", exact: true }).click();
  await expect(page.locator("tbody tr")).toHaveCount(1);
  await page.getByRole("button", { name: "Præcision", exact: true }).click();
  await expect(
    page.getByRole("img", { name: "Præcision over 1 forsøg" }),
  ).toBeVisible();
});
test("microphone rejection is explained and can be retried", async ({
  page,
}) => {
  await page.addInitScript(() =>
    Object.defineProperty(navigator.mediaDevices, "getUserMedia", {
      value: async () => {
        throw new DOMException("Denied", "NotAllowedError");
      },
    }),
  );
  await page.goto("./");
  await page.getByRole("button", { name: "Afspil reference" }).click();
  await page.getByRole("button", { name: /Syng nu/ }).click();
  await expect(page.getByRole("alert")).toContainText(
    "Mikrofonadgang er blokeret",
  );
  await expect(
    page.getByRole("button", { name: "Afspil reference" }),
  ).toBeEnabled();
  expect(
    await page.evaluate(() => localStorage.getItem("klang.history.v1")),
  ).toBeNull();
});
test("stop cancels attempt without recording a score", async ({ page }) => {
  await synthesizeMic(page);
  await page.goto("./");
  await page.getByRole("button", { name: "Afspil reference" }).click();
  await page.getByRole("button", { name: /Syng nu/ }).click();
  await expect(page.locator(".countdown")).toBeVisible();
  await page.getByRole("button", { name: "Stop forsøget" }).click();
  await page.waitForTimeout(6500);
  await expect(page.locator(".result")).toHaveCount(0);
  expect(
    await page.evaluate(() => localStorage.getItem("klang.history.v1")),
  ).toBeNull();
});
test("PWA works offline after first visit including reload", async ({
  page,
  context,
}) => {
  await page.goto("./");
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await expect(page.locator(".exercise-card")).toHaveCount(7);
  await context.setOffline(true);
  await page.reload();
  await expect(
    page.getByRole("button", { name: "Afspil reference" }),
  ).toBeVisible();
  await page.getByRole("button", { name: /07.*En lille melodi/ }).click();
  await expect(page.locator(".exercise-title h2")).toHaveText(
    "En lille melodi",
  );
  const manifest = await page.evaluate(async () => {
    const link = document.querySelector<HTMLLinkElement>("link[rel=manifest]")!;
    return fetch(link.href).then((r) => r.json());
  });
  expect(manifest.display).toBe("standalone");
});
test("desktop screenshot and no browser runtime errors", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.setViewportSize({ width: 1440, height: 1100 });
  await page.goto("./");
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: "test-results/desktop.png", fullPage: true });
  expect(errors).toEqual([]);
});
