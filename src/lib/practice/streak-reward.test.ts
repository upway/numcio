import { describe, expect, it } from "vitest";

import { STREAK_REWARD_THRESHOLD } from "@/lib/practice/constants";
import { shouldClearRewardPending, shouldShowStreakReward } from "@/lib/practice/streak-reward";

describe("shouldShowStreakReward", () => {
  it("is eligible exactly once when consecutive correct reaches the threshold", () => {
    expect(shouldShowStreakReward(STREAK_REWARD_THRESHOLD, false)).toBe(true);
  });

  it("does not fire again at 4+ without streak reset after reward", () => {
    expect(shouldShowStreakReward(STREAK_REWARD_THRESHOLD + 1, true)).toBe(false);
    expect(shouldShowStreakReward(STREAK_REWARD_THRESHOLD + 1, false)).toBe(false);
  });

  it("does not fire below the threshold", () => {
    expect(shouldShowStreakReward(STREAK_REWARD_THRESHOLD - 1, false)).toBe(false);
  });

  it("does not re-fire when reward was already shown at threshold", () => {
    expect(shouldShowStreakReward(STREAK_REWARD_THRESHOLD, true)).toBe(false);
  });
});

describe("shouldClearRewardPending", () => {
  it("clears pending state when streak drops below threshold", () => {
    expect(shouldClearRewardPending(0)).toBe(true);
    expect(shouldClearRewardPending(STREAK_REWARD_THRESHOLD - 1)).toBe(true);
  });

  it("does not clear pending at or above threshold", () => {
    expect(shouldClearRewardPending(STREAK_REWARD_THRESHOLD)).toBe(false);
    expect(shouldClearRewardPending(STREAK_REWARD_THRESHOLD + 1)).toBe(false);
  });
});
