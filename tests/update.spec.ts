import { test, expect } from "@playwright/test";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { resolve, extname } from "node:path";
import { synthesizeMic } from "./helpers";

// Serve two real Workbox releases. Changing the precached HTML revision tests
// the actual waiting/activation lifecycle, including another open app window.
test("an installed app offers a safe update, preserves history and works offline afterwards", async ({
  page,
  context,
}) => {
  test.setTimeout(40000);
  let release = 1;
  const base = process.env.TEST_BASE_PATH || "/";
  const server = createServer(async (req, res) => {
    const path = new URL(req.url!, "http://localhost").pathname;
    if (!path.startsWith(base)) {
      res.writeHead(404).end();
      return;
    }
    const relative = path.slice(base.length) || "index.html";
    const file = resolve("dist", relative);
    if (!file.startsWith(`${resolve("dist")}/`)) {
      res.writeHead(404).end();
      return;
    }
    try {
      let body = await readFile(file);
      if (relative === "sw.js")
        body = Buffer.from(
          body
            .toString()
            .replace(
              /(url:"index.html",revision:")[^"]+/,
              `$1release-${release}`,
            ),
        );
      if (relative === "index.html")
        body = Buffer.from(
          body
            .toString()
            .replace(
              "</head>",
              `<meta name="test-release" content="${release}"></head>`,
            ),
        );
      const mime: Record<string, string> = {
        ".html": "text/html",
        ".js": "application/javascript",
        ".css": "text/css",
        ".svg": "image/svg+xml",
        ".mp3": "audio/mpeg",
        ".webmanifest": "application/manifest+json",
      };
      res.writeHead(200, {
        "Content-Type": mime[extname(relative)] || "application/octet-stream",
        "Cache-Control": "no-store",
      });
      res.end(body);
    } catch {
      res.writeHead(404).end();
    }
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  const address = server.address() as { port: number };
  const url = `http://127.0.0.1:${address.port}${base}`;
  const original = [
    {
      id: "saved-before-update",
      date: "2026-12-07T10:00:00Z",
      exerciseId: "match",
      key: "v2:match:60/3",
      notes: "C4",
      version: 2,
      metrics: {
        score: 90,
        accuracy: 90,
        stability: 90,
        onset: 90,
        coverage: 1,
        accuracyCents: 8,
        stabilityCents: 5,
        onsetCents: 8,
      },
    },
  ];
  try {
    await synthesizeMic(page);
    await page.goto(url);
    await page.evaluate(async (history) => {
      localStorage.setItem("klang.history.v1", JSON.stringify(history));
      await navigator.serviceWorker.ready;
    }, original);
    await expect(
      page.getByRole("button", { name: "Opdater appen", exact: true }),
    ).toHaveCount(0);
    await page.reload();
    await expect(page.locator("meta[name=test-release]")).toHaveAttribute(
      "content",
      "1",
    );
    await page.goto(`${url}#pas/free/match`);
    await page
      .getByRole("button", { name: "Start passet", exact: true })
      .click();
    await expect(page.locator("[data-phase=reference]")).toBeVisible({
      timeout: 8000,
    });
    release = 2;
    await page.evaluate(async () => {
      (window as any).sameWindow = true;
      await (await navigator.serviceWorker.getRegistration())!.update();
    });
    await expect
      .poll(() =>
        page.evaluate(
          async () =>
            !!(await navigator.serviceWorker.getRegistration())?.waiting,
        ),
      )
      .toBe(true);
    await expect(
      page.getByRole("button", { name: "Opdater appen", exact: true }),
    ).toHaveCount(0);
    expect(await page.evaluate(() => (window as any).sameWindow)).toBe(true);
    expect(await page.evaluate(() => (window as any).stoppedTracks)).toBe(0);
    const other = await context.newPage();
    await other.goto(`${url}#pas/free/match`);
    await expect(other.locator("meta[name=test-release]")).toHaveAttribute(
      "content",
      "1",
    );
    await page
      .getByRole("button", { name: "Afslut passet", exact: true })
      .click();
    await expect(
      page.getByRole("button", { name: "Opdater appen", exact: true }),
    ).toBeVisible();
    await page.setViewportSize({ width: 320, height: 740 });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page
      .getByRole("button", { name: "Opdater appen", exact: true })
      .click();
    await expect(page.locator("meta[name=test-release]")).toHaveAttribute(
      "content",
      "2",
    );
    await expect(
      page.getByRole("button", { name: "Opdater appen", exact: true }),
    ).toHaveCount(0);
    await expect(
      page.getByRole("heading", { name: "Træn frit." }),
    ).toBeVisible();
    expect(
      await page.evaluate(
        () => JSON.parse(localStorage.getItem("klang.history.v1")!)[0],
      ),
    ).toEqual(original[0]);
    await expect(other.locator("meta[name=test-release]")).toHaveAttribute(
      "content",
      "1",
    );
    await other.goto(`${url}#traening`);
    await expect(
      other.getByRole("button", { name: "Opdater appen", exact: true }),
    ).toBeVisible();
    await other
      .getByRole("button", { name: "Opdater appen", exact: true })
      .click();
    await expect(other.locator("meta[name=test-release]")).toHaveAttribute(
      "content",
      "2",
    );
    await context.setOffline(true);
    await page.reload();
    await expect(
      page.getByRole("heading", { name: "Træn frit." }),
    ).toBeVisible();
    expect(
      await page.evaluate(
        () => JSON.parse(localStorage.getItem("klang.history.v1")!)[0],
      ),
    ).toEqual(original[0]);
    await other.close();
  } finally {
    await context.setOffline(false);
    await page.close();
    server.closeAllConnections();
    await new Promise<void>((r) => server.close(() => r()));
  }
});
