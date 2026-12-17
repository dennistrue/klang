/** Keep the iPhone status area in step with the active practice or paper screen. */
export function setSurface(stageColor?: string) {
  document.documentElement.dataset.surface = stageColor ? "stage" : "paper";
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute("content", stageColor ?? "#fff8ee");
  document
    .querySelector('meta[name="apple-mobile-web-app-status-bar-style"]')
    ?.setAttribute("content", stageColor ? "black-translucent" : "default");
}
