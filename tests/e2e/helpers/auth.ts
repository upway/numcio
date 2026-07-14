import type { Page } from "@playwright/test";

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

/** Tap picture-password buttons by seed label (e.g. apple → "Apple"). */
export async function pickPicturePassword(page: Page, slugs: PictureSlugs): Promise<void> {
  const picks: { legend: RegExp; label: string }[] = [
    { legend: /pick a fruit/i, label: PICTURE_LABELS.fruit_slug[slugs.fruit_slug] ?? slugs.fruit_slug },
    { legend: /pick an animal/i, label: PICTURE_LABELS.animal_slug[slugs.animal_slug] ?? slugs.animal_slug },
    { legend: /pick a food/i, label: PICTURE_LABELS.food_slug[slugs.food_slug] ?? slugs.food_slug },
  ];

  for (const { legend, label } of picks) {
    const fieldset = page.locator("fieldset").filter({ has: page.getByText(legend) });
    await fieldset.getByRole("button", { name: label, exact: true }).click();
  }
}

/** Complete browser sign-in via `/auth/signin` form POST flow. */
export async function signInViaBrowser(page: Page, username: string, pictures: PictureSlugs): Promise<void> {
  await page.goto("/auth/signin");
  await page.getByLabel("Your name").fill(username);
  await pickPicturePassword(page, pictures);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL(/\/practice/);
}
