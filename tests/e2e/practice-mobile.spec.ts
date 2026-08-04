import { test, expect } from "@playwright/test";

import { SESSION_DURATION_SECONDS } from "@/lib/practice/constants";
import { CHILD_A_PICTURES, CHILD_A_USERNAME } from "../fixtures/constants";
import { signInViaBrowser } from "./helpers/auth";
import { advancePracticeSessionToExpiry } from "./helpers/clock";
import { markE2eTestComplete } from "./helpers/mark-complete";
import { assertPracticePickerReady, practiceTierStartButton } from "./helpers/practice-start";
import { e2eSkipReason, isE2eReady } from "./helpers/require-e2e-env";

/**
 * Risk: test-plan #2 (secondary) — mobile in-session answer, score, rocket, and summary.
 * Seed: tests/e2e/practice-start.spec.ts
 */
test.describe("practice mobile in-session smoke", () => {
  test.beforeAll(async ({ request }, testInfo) => {
    test.skip(testInfo.project.name !== "mobile-chromium", "practice-mobile is mobile-only (Phase 4)");
    test.skip(!isE2eReady(), e2eSkipReason());

    await request.get("/practice");
  });

  test("child completes answer, score, rocket, and clock-mocked summary", async ({ page }) => {
    // Fewer rAF/Lottie timers during clock fast-forward (RocketTimer uses static fallback).
    await page.emulateMedia({ reducedMotion: "reduce" });

    // 1. Browser login as seeded child (real timers — fake clock breaks sign-in hydration)
    await signInViaBrowser(page, CHILD_A_USERNAME, CHILD_A_PICTURES);

    // 2. Picker oracle from Phase 3 helper, then install fake clock before Start
    await assertPracticePickerReady(page);
    await page.clock.install();
    await practiceTierStartButton(page).click();
    await expect(page.getByLabel("Your answer")).toBeVisible();

    // 4. Rocket timer container visible (aria-hidden progress bar wrapper)
    const rocketTimer = page.locator(".relative.mb-6.h-16").first();
    await expect(rocketTimer).toBeVisible();

    // 5. Read operands from ProblemCard aria-label and submit correct sum
    const problem = page.locator('p[aria-label*="plus"]');
    await expect(problem).toBeVisible();
    const label = await problem.getAttribute("aria-label");
    expect(label).toMatch(/(\d+) plus (\d+)/);
    const match = label?.match(/(\d+) plus (\d+)/);
    expect(match).not.toBeNull();
    if (!match) {
      return;
    }
    const correctAnswer = String(Number(match[1]) + Number(match[2]));

    const answerInput = page.getByLabel("Your answer");
    await answerInput.fill(correctAnswer);
    await page.getByRole("button", { name: "Check" }).click();

    // 6. Score increments after correct answer
    const scoreValue = page.locator("span.text-lg").filter({ hasText: "Score:" }).locator("span.font-semibold");
    await expect(scoreValue).toHaveText("1");

    // 7. Fast-forward past session duration to trigger expiry summary
    const completeResponsePromise = page.waitForResponse(
      (response) => response.url().includes("/api/practice/complete") && response.request().method() === "POST",
    );
    await advancePracticeSessionToExpiry(page, SESSION_DURATION_SECONDS);

    // 8. Session summary visible without waiting the full session duration
    await expect(page.getByRole("heading", { name: "Session complete!" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Play again" })).toBeVisible();

    // 9. Optional: complete API persisted child session
    const completeResponse = await completeResponsePromise;
    expect(completeResponse.status()).toBe(200);

    markE2eTestComplete();
  });
});
