export type RocketPhase = "launch" | "fly" | "land";

/** Launch phase ratio (~5% of session; ~6s of 120s). */
export const LAUNCH_RATIO = 0.05;

/** Landing phase ratio (~10% of session; ~12s of 120s). */
export const LAND_RATIO = 0.1;

export function getRocketPhase(elapsedSeconds: number, durationSeconds: number): RocketPhase {
  if (durationSeconds <= 0) {
    return "launch";
  }

  const launchEnd = durationSeconds * LAUNCH_RATIO;
  const landStart = durationSeconds * (1 - LAND_RATIO);

  if (elapsedSeconds < launchEnd) {
    return "launch";
  }

  if (elapsedSeconds < landStart) {
    return "fly";
  }

  return "land";
}
