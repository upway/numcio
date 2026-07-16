import { test } from "@playwright/test";

import { CHILD_A_PICTURES, CHILD_A_USERNAME } from "../fixtures/constants";
import { signInViaBrowser } from "./helpers/auth";
import { markE2eTestComplete } from "./helpers/mark-complete";
import { assertCanStartPracticeSession } from "./helpers/practice-start";
import { e2eSkipReason, isE2eReady } from "./helpers/require-e2e-env";

test.describe("practice session start", () => {
  test.beforeAll(() => {
    test.skip(!isE2eReady(), e2eSkipReason());
  });

  test("seeded child can start a practice session", async ({ page }) => {
    await signInViaBrowser(page, CHILD_A_USERNAME, CHILD_A_PICTURES);
    await assertCanStartPracticeSession(page);
    markE2eTestComplete();
  });
});
