import type { Page } from "@playwright/test";

import { SESSION_DURATION_SECONDS } from "@/lib/practice/constants";

/**
 * Fast-forward the session timer past expiry without waiting real wall time.
 * Requires `page.clock.install()` before the session phase starts.
 */
export async function advancePracticeSessionToExpiry(
  page: Page,
  durationSeconds = SESSION_DURATION_SECONDS,
  bufferMs = 500,
): Promise<void> {
  await page.clock.fastForward(durationSeconds * 1000 + bufferMs);
}
