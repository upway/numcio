import { expect, type Page } from "@playwright/test";

const PRACTICE_SET_TITLE = "Addition up to 10";

/**
 * Shared Phase 3 oracle: a seeded child can start practice from the SSR-loaded picker.
 */
export async function assertPracticePickerReady(page: Page): Promise<void> {
  await expect(page.getByText("Hi, testa!")).toBeVisible();
  await expect(page.getByText("Pick a practice set")).toBeVisible();
  await expect(page.getByText(PRACTICE_SET_TITLE)).toBeVisible();

  const startButton = page.getByRole("button", { name: "Start" });
  await expect(startButton).toBeEnabled();
}

export async function assertCanStartPracticeSession(page: Page): Promise<void> {
  await assertPracticePickerReady(page);
  await page.getByRole("button", { name: "Start" }).click();
  await expect(page.getByLabel("Your answer")).toBeVisible();
}
