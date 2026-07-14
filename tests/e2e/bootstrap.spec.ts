import { test, expect } from "@playwright/test";

import { e2eSkipReason, isE2eReady } from "./helpers/require-e2e-env";

test.describe("e2e bootstrap", () => {
  test.beforeAll(() => {
    test.skip(!isE2eReady(), e2eSkipReason());
  });

  test("dev server responds on home page", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveURL(/\//);
  });
});
