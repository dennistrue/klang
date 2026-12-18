import { expect, test, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { sampleClockMic, type ClockMic } from "./helpers";
import { SONG_HISTORY, type SongAttempt } from "../src/songs/progress";

const state = (page: Page) =>
  page.evaluate(() => {
    const { micCalls, stoppedTracks } = window as unknown as ClockMic;
    return [micCalls, stoppedTracks];
  });
const attempts = (page: Page) =>
  page.evaluate(
    (key): SongAttempt[] => JSON.parse(localStorage.getItem(key) ?? "[]"),
    SONG_HISTORY,
  );
async function firstLine(page: Page) {
  await page.goto("./#songs/silent-night");
  await page.locator(".edit-mix").click();
  await page.getByRole("button", { name: "Clear", exact: true }).click();
  await page.locator(".editor-line").first().click();
  await page.getByRole("button", { name: /^Use 1 line / }).click();
  await page.getByLabel("Practice mode").selectOption("only");
}
test.use({ viewport: { width: 390, height: 844 } });
test("Songs has an offline player, private file validation, and an editable order with no mic in Preview", async ({
  page,
  context,
}) => {
  test.setTimeout(52000);
  await sampleClockMic(page);
  await page.goto("./");
  await page.getByRole("link", { name: "Songs", exact: true }).click();
  await page.locator(".song-import input").setInputFiles({
    name: "No-Surprises.pitchstory",
    mimeType: "application/octet-stream",
    buffer: Buffer.from("{}"),
  });
  await expect(page.getByRole("alert")).toContainText("Choose the original");
  await page.getByRole("link", { name: "Practise Silent Night" }).click();
  await page.locator(".edit-mix").click();
  await page.getByRole("button", { name: "Only Verse 1" }).click();
  await page.getByRole("button", { name: "Add Verse 1 again" }).click();
  await page.getByRole("button", { name: "My mix 12" }).click();
  await page.getByLabel("Move item 1 down").click();
  await page.getByLabel("Remove item 3", { exact: true }).click();
  await page.getByRole("button", { name: /^Use 11 lines / }).click();
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await page.reload();
  await context.setOffline(true);
  await page.reload();
  await expect(page.locator(".edit-mix")).toContainText("11 lines");
  await expect(
    page.getByRole("img", { name: /Verse 1 · All is calm/ }),
  ).toBeVisible();
  const keys: string[] = [];
  page.on("request", (req) => {
    const path = new URL(req.url()).pathname;
    if (path.includes("/audio/")) keys.push(path);
  });
  const guide = page.getByRole("switch", { name: "Melody guide" });
  await expect(guide).toHaveAttribute("aria-checked", "false");
  await guide.click();
  await expect(guide).toHaveAttribute("aria-checked", "true");
  await page.getByRole("button", { name: "Preview", exact: true }).click();
  const melody = page.getByRole("switch", { name: "Melody", exact: true });
  await expect(melody).toHaveAttribute("aria-checked", "true");
  expect(keys.length).toBeGreaterThan(1);
  expect(keys.every((path) => /\/audio\/piano\/[^/]+\.mp3$/.test(path))).toBe(
    true,
  );
  await melody.click();
  await expect(page.locator(".stage-tip")).toContainText("Piano chords only");
  await page.getByRole("button", { name: "Pause", exact: true }).click();
  await expect(melody).toHaveAttribute("aria-checked", "false");
  await melody.click();
  await expect(melody).toHaveAttribute("aria-checked", "true");
  await page.getByRole("button", { name: "Resume", exact: true }).click();
  await expect(page.locator(".mix-status")).toContainText("Piano preview");
  await expect(melody).toHaveAttribute("aria-checked", "true");
  await melody.click();
  await expect(melody).toHaveAttribute("aria-checked", "false");
  await page.getByRole("button", { name: "Stop", exact: true }).click();
  await expect(guide).toHaveAttribute("aria-checked", "true");
  expect(await state(page)).toEqual([0, 0]);
  expect(await attempts(page)).toHaveLength(0);
});

test("a loop saves each sung line once, keeps a comparable trend offline, and exports it separately", async ({
  page,
  context,
}) => {
  test.setTimeout(52000);
  await sampleClockMic(page, { hz: 233.08188 });
  await firstLine(page);
  await page.getByRole("button", { name: "Loop", exact: true }).click();
  await page.getByRole("button", { name: "Sing & score" }).click();
  await expect
    .poll(async () => (await attempts(page)).length, { timeout: 24000 })
    .toBeGreaterThanOrEqual(2);
  await page.locator(".running-transport .song-sub").click();
  await expect(page.locator(".scored-lines details")).toHaveCount(2);
  const rows = await attempts(page);
  expect(rows.map((r) => r.line)).toEqual([0, 0]);
  expect(rows[0].score).toBeGreaterThan(30);
  expect(rows[0].score).toBeLessThan(80);
  expect(rows[0].score).toBe(rows[1].score);
  expect(rows[0].take).not.toBe(rows[1].take);
  expect(await state(page)).toEqual([1, 1]);
  expect(
    await page.evaluate(() => localStorage.getItem("klang.history.v1")),
  ).toBeNull();
  await expect(page.locator(".full-takes")).toHaveCount(0);
  await page.locator(".scored-lines summary").last().click();
  await page.getByRole("link", { name: "View progress" }).click();
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await page.reload();
  await context.setOffline(true);
  await page.reload();
  await expect(page.locator(".song-ledger details")).toHaveCount(2);
  await expect(page.locator(".trend-plot circle")).toHaveCount(2);
  await page
    .getByLabel("Measurement", { exact: true })
    .selectOption("accuracyCents");
  await expect(page.locator(".trend-stats")).toContainText("¢");
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [844, 390],
  ]) {
    await page.setViewportSize({ width, height });
    expect(
      await page.evaluate(() => {
        const stats = document
          .querySelector(".trend-stats")!
          .getBoundingClientRect();
        const plot = document
          .querySelector(".trend-plot")!
          .getBoundingClientRect();
        return (
          stats.bottom <= plot.top &&
          document.documentElement.scrollWidth <= innerWidth
        );
      }),
    ).toBe(true);
  }
  await page.getByLabel("Song part").selectOption("section-0");
  await expect(page.getByText("No complete takes yet")).toBeVisible();
  await page.getByLabel("Song part").selectOption("line-0");
  await page.getByText("Practise this line", { exact: true }).click();
  await expect(page.getByLabel("Practice mode")).toHaveValue("only");
  await expect(
    page.getByRole("button", { name: "Loop", exact: true }),
  ).toHaveAttribute("aria-pressed", "false");
  await page.goto("./#indstillinger");
  const pending = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export history" }).click();
  const data = JSON.parse(await readFile(await (await pending).path(), "utf8"));
  expect(data).toEqual({
    format: "pitch-story-history-v2",
    lessons: [],
    songs: rows,
  });
  await page
    .getByRole("button", { name: "Delete history", exact: true })
    .click();
  await page.getByRole("button", { name: "Yes, delete history" }).click();
  expect(await attempts(page)).toHaveLength(0);
});

test("the piano and scoring keep going across a delayed browser timer", async ({
  page,
}) => {
  test.setTimeout(42000);
  await sampleClockMic(page, { hz: 233.08188 });
  type DelayedClock = ClockMic & { firstTick?: number };
  await page.addInitScript(() => {
    // Let audio and the real microphone worklet run while withholding the
    // player's first few timer callbacks, as seen on busy WebKit devices.
    const state = window as unknown as DelayedClock;
    const timers: Window = window;
    const native = timers.setInterval.bind(timers);
    timers.setInterval = (callback, delay, ...args) => {
      const clock = state.testVoice?.context;
      if (!clock || typeof callback !== "function")
        return native(callback, delay, ...args);
      const start = clock.currentTime;
      return native(() => {
        const elapsed = clock.currentTime - start;
        if (elapsed < 4.5) return;
        state.firstTick ??= elapsed;
        callback(...args);
      }, delay);
    };
  });
  await firstLine(page);
  await page.getByRole("switch", { name: "Melody guide" }).click();
  await page.getByRole("button", { name: "Sing & score" }).click();
  await expect(page.locator(".song-results")).toBeVisible({ timeout: 22000 });
  expect(
    await page.evaluate(() => (window as unknown as DelayedClock).firstTick),
  ).toBeGreaterThanOrEqual(4.5);
  const rows = await attempts(page);
  expect(rows).toHaveLength(1);
  expect(rows[0]).toMatchObject({ line: 0, guide: true, sound: "piano" });
  expect(await state(page)).toEqual([1, 1]);
  await expect(page.getByRole("alert")).toHaveCount(0);
});

test("an interrupted line and a silent mic leave no invented scores", async ({
  page,
}) => {
  await sampleClockMic(page, { level: 0 });
  await firstLine(page);
  await page.getByRole("button", { name: "Sing & score" }).click();
  await expect(page.locator(".roll-status")).toContainText("Your turn", {
    timeout: 8000,
  });
  await page.getByRole("button", { name: "Pause", exact: true }).click();
  expect(await state(page)).toEqual([1, 1]);
  expect(await attempts(page)).toHaveLength(0);
  await page.getByRole("button", { name: "Resume" }).click();
  await expect(page.getByText("No clear voice", { exact: true })).toBeVisible({
    timeout: 17000,
  });
  expect(await state(page)).toEqual([2, 2]);
  expect(await attempts(page)).toHaveLength(0);
});

test("Progress keeps whole choruses, individual lines and guide settings distinct", async ({
  page,
}) => {
  const row = (
    take: string,
    order: number,
    score: number,
    sound: "sine" | "piano",
  ): SongAttempt => ({
    song: "auld-lang-syne",
    line: 4 + order,
    order,
    take,
    date: new Date(1762000000000 + order * 5000).toISOString(),
    version: 1,
    chart: 1,
    key: 2,
    octave: false,
    guide: true,
    sound,
    only: true,
    perLine: false,
    sync: "",
    score,
    accuracyCents: 20,
    stabilityCents: 4,
    onsetCents: 21,
    coverage: 95,
    inTune: 80,
  });
  const entries = [
    ...[0, 1, 2, 3].map((i) => row("first", i, 60 + i * 2, "piano")),
    ...[0, 1, 2, 3].map((i) => row("second", i, 80 + i * 2, "piano")),
    ...[0, 1, 2, 3].map((i) => row("sine", i, 74, "sine")),
    row("partial", 0, 91, "sine"),
  ];
  await page.addInitScript(
    ({ key, entries }) => localStorage.setItem(key, JSON.stringify(entries)),
    { key: SONG_HISTORY, entries },
  );
  await page.goto("./#songs/auld-lang-syne/history/section-4");
  await expect(page.locator(".trend-stats strong").first()).toHaveText("74");
  await expect(page.locator(".trend-baseline")).toContainText(
    "band arrangement",
  );
  await expect(page.getByLabel("Compare like for like")).toContainText(
    "Band + sine guide",
  );
  await expect(page.locator(".song-ledger details")).toHaveCount(1);
  await page.getByLabel("Compare like for like").selectOption({ index: 1 });
  await expect(page.locator(".trend-stats strong")).toHaveText([
    "83",
    "83",
    "+20",
  ]);
  await page.getByLabel("Song part").selectOption("line-4");
  await page.reload();
  await expect(page.locator(".trend-stats strong")).toHaveText([
    "91",
    "91",
    "+17",
  ]);
  await page
    .getByLabel("Measurement", { exact: true })
    .selectOption("onsetCents");
  await expect(page.locator(".trend-stats strong").first()).toHaveText("21¢");
  await page.getByText("Practise this line", { exact: true }).click();
  await expect(
    page.getByRole("switch", { name: "Melody guide" }),
  ).toHaveAttribute("aria-checked", "true");
  await expect(page.locator(".edit-mix")).toContainText("1 line · B♭ major");
  await expect(page.locator(".stage-hint")).toContainText("Piano + melody");
  expect(await attempts(page)).toEqual(entries);
});

test("Songs recovers from a denied microphone without saving or disturbing a lesson", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator.mediaDevices, "getUserMedia", {
      value: async () => {
        throw new DOMException("Denied", "NotAllowedError");
      },
    });
  });
  await firstLine(page);
  await page.getByRole("button", { name: "Sing & score" }).click();
  await expect(page.getByRole("alert")).toContainText("Microphone access");
  expect(await attempts(page)).toHaveLength(0);
  await page.getByRole("button", { name: "Preview", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Pause", exact: true }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Songs", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Songs", exact: true }),
  ).toBeVisible();
  expect(await attempts(page)).toHaveLength(0);
});

test("private links disappear from the address, reject wrong codes locally and keep the songbook usable", async ({
  page,
}) => {
  const invalid = "12345678-90abcdef-12345678-90abcdef";
  const requests: string[] = [];
  page.on("request", (r) => requests.push(r.url()));
  await sampleClockMic(page);
  await page.goto("./#sti/songs/add/" + invalid);
  await expect(page.getByRole("alert")).toContainText("does not match");
  await expect(page).toHaveURL(/#songs\/add$/);
  expect(
    await page.evaluate(() =>
      JSON.stringify([history.state, localStorage, sessionStorage]),
    ),
  ).not.toContain(invalid);
  await page.getByRole("link", { name: "Songs", exact: true }).click();
  await expect(
    page.getByRole("link", { name: "Unlock Forrest Gump" }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Unlock No Surprises" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Unlock Forrest Gump" }).click();
  await page
    .getByLabel("Song code or private link")
    .fill("https://example.org/#sti/songs/add/" + invalid);
  await page.getByRole("button", { name: "Unlock songs" }).click();
  await expect(page.getByRole("alert")).toContainText("does not match");
  await page.getByRole("link", { name: "Songs", exact: true }).click();
  await page.getByRole("link", { name: "Practise Auld Lang Syne" }).click();
  await expect(page.locator(".song-hero h1")).toHaveText("Auld Lang Syne");
  expect(
    requests.some(
      (r) =>
        r.endsWith(".bin") || r.includes(invalid) || r.includes("example.org"),
    ),
  ).toBe(false);
  expect(await attempts(page)).toHaveLength(0);
  expect(await state(page)).toEqual([0, 0]);
});
