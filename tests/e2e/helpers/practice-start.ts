import { expect, type Locator, type Page } from "@playwright/test";

const TIER_TITLES = ["Warm-up", "Practice", "Challenge"] as const;
const TIER_SUBTITLES = ["Numbers up to 10", "Numbers up to 20", "Numbers up to 100"] as const;

/** PracticeApp is `client:only` — scope assertions away from the Topbar "Practice" link. */
function practiceIsland(page: Page): Locator {
  return page.locator("astro-island").filter({ has: page.getByText("Pick a practice set") });
}

/**
 * Start button on the Practice (middle) tier row — not the first Start in the picker.
 */
export function practiceTierStartButton(page: Page): Locator {
  return practiceIsland(page)
    .locator("div.flex.items-center.justify-between")
    .filter({ has: page.locator("p", { hasText: /^Practice$/ }) })
    .filter({ has: page.getByText("Numbers up to 20", { exact: true }) })
    .getByRole("button", { name: "Start" });
}

/**
 * Shared oracle: seeded child sees the three-tier picker with titles and subtitles.
 */
export async function assertPracticePickerReady(page: Page): Promise<void> {
  const island = practiceIsland(page);
  await expect(island.getByText("Hi, testa!")).toBeVisible();
  await expect(island.getByText("Pick a practice set")).toBeVisible();

  for (const title of TIER_TITLES) {
    await expect(island.locator("p", { hasText: new RegExp(`^${title}$`) })).toBeVisible();
  }
  for (const subtitle of TIER_SUBTITLES) {
    await expect(island.getByText(subtitle, { exact: true })).toBeVisible();
  }

  await expect(practiceTierStartButton(page)).toBeEnabled();
}

export async function assertCanStartPracticeSession(page: Page): Promise<void> {
  await assertPracticePickerReady(page);
  await practiceTierStartButton(page).click();
  await expect(page.getByLabel("Your answer")).toBeVisible();
}
