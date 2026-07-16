import { defineConfig, devices } from "@playwright/test";
import { resolve } from "node:path";

import { parseEnvFile } from "./tests/helpers/test-env";

const root = process.cwd();
const testEnv = {
  ...parseEnvFile(resolve(root, ".env.test")),
  ...parseEnvFile(resolve(root, ".env.test.local")),
};

const useExternalDev = process.env.E2E_EXTERNAL_DEV?.trim() === "1";

/** @see https://playwright.dev/docs/test-configuration */
export default defineConfig({
  testDir: "./tests/e2e",
  testMatch: "**/*.spec.ts",
  fullyParallel: false,
  forbidOnly: Boolean(process.env.CI),
  retries: 0,
  workers: 1,
  timeout: 120_000,
  expect: { timeout: 15_000 },
  reporter: "line",
  globalSetup: "./tests/e2e/global-setup.ts",
  globalTimeout: process.env.CI ? 600_000 : 0,
  use: {
    baseURL: "http://localhost:4321",
    navigationTimeout: 120_000,
    actionTimeout: 30_000,
    trace: "on-first-retry",
  },
  projects: [
    {
      name: "desktop-chromium",
      use: {
        viewport: { width: 1280, height: 720 },
        browserName: "chromium",
      },
    },
    {
      name: "mobile-chromium",
      use: {
        ...devices["iPhone 13"],
        browserName: "chromium",
      },
    },
  ],
  // Playwright-started `astro dev` often hangs on Windows teardown (~5 min). Local :fast
  // scripts pass E2E_EXTERNAL_DEV=1 — run `npm run dev` in another terminal instead.
  webServer: useExternalDev
    ? undefined
    : {
        command: "npm run dev",
        url: "http://localhost:4321",
        reuseExistingServer: !process.env.CI,
        timeout: 120_000,
        env: {
          ...process.env,
          ...testEnv,
        },
      },
});
