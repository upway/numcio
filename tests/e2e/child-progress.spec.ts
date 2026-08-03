import { expect, test } from "@playwright/test";

import { CHILD_A_PICTURES, CHILD_A_USERNAME } from "../fixtures/constants";
import { signInViaBrowser } from "./helpers/auth";
import { markE2eTestComplete } from "./helpers/mark-complete";
import { e2eSkipReason, isE2eReady } from "./helpers/require-e2e-env";

test.describe("child progress smoke", () => {
  test.beforeAll(async ({ request }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop-chromium", "child-progress is desktop-only");
    test.skip(!isE2eReady(), e2eSkipReason());

    await request.get("/auth/signin");
  });

  test("guest visiting /progress is redirected to sign-in", async ({ page }) => {
    await page.goto("/progress");
    await expect(page).toHaveURL(/\/auth\/signin/);
    markE2eTestComplete();
  });

  test("logged-in child sees Topbar Progress and empty state", async ({ page }) => {
    await signInViaBrowser(page, CHILD_A_USERNAME, CHILD_A_PICTURES);

    await expect(page.getByRole("link", { name: "Progress" })).toBeVisible();

    await page.goto("/progress");
    await expect(page).toHaveURL(/\/progress/);
    await expect(page.getByText("No trips yet!")).toBeVisible();
    await expect(page.getByRole("link", { name: "Go practice" })).toBeVisible();

    markE2eTestComplete();
  });
});
