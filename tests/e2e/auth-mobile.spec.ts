import { test, expect } from "@playwright/test";

import { CHILD_A_PICTURES, CHILD_A_USERNAME, CHILD_B_PICTURES, GENERIC_ERROR } from "../fixtures/constants";
import { attemptSignInViaBrowser, signInViaBrowser } from "./helpers/auth";
import { e2eSkipReason, isE2eReady } from "./helpers/require-e2e-env";

// Locators: PicturePasswordPicker renders three fieldsets with legends
// "Pick a fruit/animal/food"; buttons are matched by visible label (Apple, Dog, …).
const PICTURE_FIELDSET_LEGENDS = [/pick a fruit/i, /pick an animal/i, /pick a food/i] as const;

test.describe("auth mobile smoke", () => {
  test.beforeAll(async ({ request }, testInfo) => {
    test.skip(testInfo.project.name !== "mobile-chromium", "auth-mobile is mobile-only (Phase 2)");
    test.skip(!isE2eReady(), e2eSkipReason());

    // First Astro dev hit compiles the route — warm up before timed assertions.
    await request.get("/auth/signin");
  });

  test("happy path login lands on practice", async ({ page }) => {
    await signInViaBrowser(page, CHILD_A_USERNAME, CHILD_A_PICTURES);
    await expect(page.getByText(`Hi, ${CHILD_A_USERNAME}!`)).toBeVisible();
  });

  test("wrong password shows generic error", async ({ page }) => {
    await attemptSignInViaBrowser(page, CHILD_A_USERNAME, CHILD_B_PICTURES);
    await expect(page).toHaveURL(/\/auth\/signin/);
    await expect(page.getByText(GENERIC_ERROR)).toBeVisible();
  });

  test("unknown username shows generic error", async ({ page }) => {
    await attemptSignInViaBrowser(page, "nouser", CHILD_A_PICTURES);
    await expect(page).toHaveURL(/\/auth\/signin/);
    await expect(page.getByText(GENERIC_ERROR)).toBeVisible();
  });

  test("wrong password and unknown user errors are byte-identical", async ({ page }) => {
    await attemptSignInViaBrowser(page, CHILD_A_USERNAME, CHILD_B_PICTURES);
    await expect(page.getByText(GENERIC_ERROR)).toBeVisible();
    const wrongPasswordError = await page.getByText(GENERIC_ERROR).textContent();

    await attemptSignInViaBrowser(page, "nouser", CHILD_A_PICTURES);
    await expect(page.getByText(GENERIC_ERROR)).toBeVisible();
    const unknownUserError = await page.getByText(GENERIC_ERROR).textContent();

    expect(wrongPasswordError).toBe(GENERIC_ERROR);
    expect(unknownUserError).toBe(GENERIC_ERROR);
    expect(unknownUserError).toBe(wrongPasswordError);
  });

  test("picture picker fieldsets fit viewport width", async ({ page }) => {
    await page.goto("/auth/signin", { waitUntil: "domcontentloaded", timeout: 120_000 });
    const viewport = page.viewportSize();
    expect(viewport).not.toBeNull();
    if (!viewport) {
      return;
    }

    for (const legend of PICTURE_FIELDSET_LEGENDS) {
      const fieldset = page.locator("fieldset").filter({ has: page.getByText(legend) });
      await fieldset.getByRole("button").first().click();

      const box = await fieldset.boundingBox();
      expect(box).not.toBeNull();
      if (!box) {
        return;
      }

      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.width).toBeLessThanOrEqual(viewport.width);
      expect(box.x + box.width).toBeLessThanOrEqual(viewport.width);
    }
  });
});
