// Build PWA icons from the same original vector character used in the header.
import { readFile, writeFile, copyFile } from "node:fs/promises";
import { chromium } from "@playwright/test";
const source = await readFile("public/pitch-story-mark.svg", "utf8");
const drawing = source
  .replace(/^[\s\S]*?<svg[^>]*>/, "")
  .replace(/<\/svg>\s*$/, "");
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512"><rect width="512" height="512" fill="#fff8ee"/><circle cx="368" cy="131" r="47" fill="#f8dda0"/><path d="M0 437Q167 343 352 448T600 430V512H0Z" fill="#b9cebb"/><path d="M0 479Q220 407 512 467V512H0Z" fill="#eadbb4"/><g transform="translate(88 72) scale(3.5)">${drawing}</g></svg>`;
await writeFile("public/pitch-story-icon.svg", svg);
for (const legacy of ["icon.svg", "sonra-icon.svg"])
  await writeFile(`public/${legacy}`, svg);
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
try {
  for (const [size, suffix] of [
    [180, "apple-touch-icon.png"],
    [192, "icon-192.png"],
    [512, "icon-512.png"],
  ]) {
    const page = await browser.newPage({
      viewport: { width: size, height: size },
      deviceScaleFactor: 1,
    });
    await page.setContent(
      `<style>html,body{margin:0}svg{display:block;width:100vw;height:100vh}</style>${svg}`,
    );
    await page.screenshot({ path: `public/pitch-story-${suffix}` });
    for (const legacy of [suffix, `sonra-${suffix}`])
      await copyFile(`public/pitch-story-${suffix}`, `public/${legacy}`);
    await page.close();
  }
} finally {
  await browser.close();
}
