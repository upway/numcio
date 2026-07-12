# Deferrals — testing-practice-session-domain

Known gaps and deferred product behavior outside current phase scope.

## Reward overlay during wrong-answer celebration

**Observed behavior:** When a wrong answer is submitted while the streak reward animation is visible, `shouldClearRewardPending` clears `rewardPendingRef` but `showReward` stays true until `handleRewardComplete` runs. The celebration overlay can overlap the answer input.

**Deferred to:** Phase 2/3 or follow-up product fix.

**Fix sketch:** Call `setShowReward(false)` when `shouldClearRewardPending(consecutiveCorrect)` is true in the reward effect.

## StreakReward hardcoded copy drift

**Observed behavior:** `StreakReward.tsx` hardcodes `"3 in a row!"` instead of importing `STREAK_REWARD_THRESHOLD`.

**Deferred to:** Out of scope per plan "What We're NOT Doing".

## Mobile viewport smoke

**Observed behavior:** No Playwright/viewport tests for `/practice` on narrow portrait layouts.

**Deferred to:** Test-plan Phase 3 (risk #2 layout).
