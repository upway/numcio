import { expect, type Page } from "@playwright/test";

/** Picture slugs submitted as hidden inputs on auth forms. */
export interface PictureSlugs {
  fruit_slug: string;
  animal_slug: string;
  food_slug: string;
}

const PICTURE_LABELS: Record<keyof PictureSlugs, Record<string, string>> = {
  fruit_slug: { apple: "Apple", banana: "Banana" },
  animal_slug: { dog: "Dog", cat: "Cat" },
  food_slug: { pizza: "Pizza", bread: "Bread" },
};

/** Astro + Cloudflare dev cold-compiles routes on first hit — allow up to 2 minutes. */
const NAV_OPTS = { waitUntil: "domcontentloaded" as const, timeout: 120_000 };
const SIGN_IN_NAV_TIMEOUT_MS = 120_000;

/** Wait for the React sign-in island (`client:load`) before interacting. */
async function waitForSignInForm(page: Page): Promise<void> {
  await expect(page.getByLabel("Your name")).toBeVisible({ timeout: 60_000 });
  await expect(page.getByRole("button", { name: "Sign in" })).toBeEnabled();
  await expect(page.locator("fieldset").first().getByRole("button").first()).toBeVisible();
}

/**
 * Tap picture-password buttons by accessible name (aria-label from ImagePickerGrid).
 * Fieldsets are scoped via PicturePasswordPicker legends.
 */
export async function pickPicturePassword(page: Page, slugs: PictureSlugs): Promise<void> {
  const picks: { legend: RegExp; label: string }[] = [
    { legend: /pick a fruit/i, label: PICTURE_LABELS.fruit_slug[slugs.fruit_slug] ?? slugs.fruit_slug },
    { legend: /pick an animal/i, label: PICTURE_LABELS.animal_slug[slugs.animal_slug] ?? slugs.animal_slug },
    { legend: /pick a food/i, label: PICTURE_LABELS.food_slug[slugs.food_slug] ?? slugs.food_slug },
  ];

  for (const { legend, label } of picks) {
    const fieldset = page.locator("fieldset").filter({ has: page.getByText(legend) });
    const button = fieldset.getByRole("button", { name: label, exact: true });
    await expect(button).toBeVisible();
    await button.click();
    await expect(button).toHaveAttribute("aria-pressed", "true");
  }
}

/** Fill and submit sign-in without waiting for navigation (failed-login flows). */
export async function attemptSignInViaBrowser(page: Page, username: string, pictures: PictureSlugs): Promise<void> {
  await page.goto("/auth/signin", NAV_OPTS);
  await waitForSignInForm(page);
  const usernameInput = page.getByLabel("Your name");
  await usernameInput.click();
  await usernameInput.clear();
  await usernameInput.pressSequentially(username);
  await expect(usernameInput).toHaveValue(username);
  await pickPicturePassword(page, pictures);
  await page.getByRole("button", { name: "Sign in" }).click();
}

/** Complete browser sign-in via `/auth/signin` form POST flow. */
export async function signInViaBrowser(page: Page, username: string, pictures: PictureSlugs): Promise<void> {
  await attemptSignInViaBrowser(page, username, pictures);
  await expect(page).toHaveURL(/\/practice/, { timeout: SIGN_IN_NAV_TIMEOUT_MS });
}
