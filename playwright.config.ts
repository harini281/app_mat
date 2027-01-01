import "dotenv/config";
import { defineConfig } from "@playwright/test";
/** Runs against a local build with the development database. Start from a freshly seeded database. */
export default defineConfig({
  testDir: "tests/e2e", timeout: 120_000, workers: 1, retries: 0, reporter: "list",
  use: { baseURL: process.env.SITE_URL || "http://localhost:3000", viewport: { width: 1280, height: 850 }, reducedMotion: "reduce", screenshot: "only-on-failure", launchOptions: { executablePath: process.env.CHROMIUM_PATH || undefined } },
  webServer: { command: "npm run start", url: "http://localhost:3000/robots.txt", reuseExistingServer: true, timeout: 60_000 },
});
