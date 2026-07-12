import { STREAK_REWARD_THRESHOLD } from "@/lib/practice/constants";

export function shouldClearRewardPending(
  consecutiveCorrect: number,
  threshold: number = STREAK_REWARD_THRESHOLD,
): boolean {
  return consecutiveCorrect < threshold;
}

export function shouldShowStreakReward(
  consecutiveCorrect: number,
  rewardAlreadyShown: boolean,
  threshold: number = STREAK_REWARD_THRESHOLD,
): boolean {
  return consecutiveCorrect === threshold && !rewardAlreadyShown;
}
