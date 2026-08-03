import type { LastSessionDTO } from "@/types";

export type PracticeMode = "guest" | "child";

export const GUEST_SIGNUP_HREF = "/auth/signup";

/** Child progress page — post-session CTA and Topbar target. */
export const CHILD_PROGRESS_HREF = "/progress";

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
