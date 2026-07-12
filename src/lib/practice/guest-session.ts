import type { LastSessionDTO } from "@/types";

export type PracticeMode = "guest" | "child";

export const GUEST_SIGNUP_HREF = "/auth/signup";

export function shouldCallCompleteApi(mode: PracticeMode): boolean {
  return mode === "child";
}

export function buildEphemeralSession(score: number, durationSeconds: number, completedAt: string): LastSessionDTO {
  return {
    score,
    duration_seconds: durationSeconds,
    completed_at: completedAt,
  };
}
