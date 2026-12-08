import { defineConfig, devices } from "@playwright/test";
const base = process.env.TEST_BASE_PATH || "/";
export default defineConfig({
  testDir: "tests",
  fullyParallel: true,
  // These tests schedule real Web Audio clocks; avoid competing audio workloads in CI.
  workers: process.env.CI ? 1 : undefined,
  timeout: 30000,
  use: { baseURL: `http://localhost:3000${base}`, trace: "retain-on-failure" },
  projects: [
    {
      name: "chromium",
      use: {
        ...devices["Desktop Chrome"],
        launchOptions: process.env.CI
          ? {}
          : { executablePath: "/usr/bin/chromium", args: ["--no-sandbox"] },
      },
    },
  ],
  webServer: {
    command: "npm run preview",
    env: { BASE_PATH: base },
    url: `http://localhost:3000${base}`,
    reuseExistingServer: !process.env.CI,
  },
});
