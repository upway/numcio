import { defineConfig, devices } from "@playwright/test";
import { resolve } from "node:path";

import { parseEnvFile } from "./tests/helpers/test-env";

const root = process.cwd();
const testEnv = {
  ...parseEnvFile(resolve(root, ".env.test")),
  ...parseEnvFile(resolve(root, ".env.test.local")),
};

/** @see https://playwright.dev/docs/test-configuration */
export default defineConfig({
  testDir: "./tests/e2e",
  testMatch: "**/*.spec.ts",
  fullyParallel: false,
  forbidOnly: Boolean(process.env.CI),
  retries: 0,
  workers: 1,
  reporter: "list",
  globalSetup: "./tests/e2e/global-setup.ts",
  use: {
    baseURL: "http://localhost:4321",
    trace: "on-first-retry",
  },
  projects: [
    {
      name: "mobile-chromium",
      use: {
        ...devices["iPhone 13"],
        browserName: "chromium",
      },
    },
  ],
  webServer: {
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
