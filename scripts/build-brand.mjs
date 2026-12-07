// Render our own vector source at the exact PWA sizes. Requires local Chromium.
// This is an asset build step, not a runtime dependency.
import { readFile, writeFile, copyFile } from "node:fs/promises";
import { chromium } from "@playwright/test";
const source = await readFile("src/components/Brand.tsx", "utf8");
const paths = [
  ...source.split("export function Brand()")[0].matchAll(/d="([^"]+)"/g),
].map((m) => m[1]);
if (paths.length !== 2) throw new Error("Expected the two Sonra mark ribbons");
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512"><rect width="512" height="512" fill="#181c2a"/><g transform="translate(86.4 86.4) scale(5.3)"><path d="${paths[0]}" fill="#b5a2f1"/><path d="${paths[1]}" fill="#f3efe9"/></g></svg>`;
await writeFile("public/sonra-icon.svg", svg);
await writeFile("public/icon.svg", svg);
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
try {
  for (const [size, name] of [
    [180, "sonra-apple-touch-icon.png"],
    [192, "sonra-icon-192.png"],
    [512, "sonra-icon-512.png"],
  ]) {
    const page = await browser.newPage({
      viewport: { width: size, height: size },
      deviceScaleFactor: 1,
    });
    await page.setContent(
      `<style>html,body{margin:0}svg{display:block;width:100vw;height:100vh}</style>${svg}`,
    );
    await page.screenshot({ path: `public/${name}` });
    // Older installed PWAs may still request the original icon URLs.
    await copyFile(`public/${name}`, `public/${name.replace("sonra-", "")}`);
    await page.close();
  }
} finally {
  await browser.close();
}
