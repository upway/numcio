import { describe, expect, it } from "vitest";

import {
  buildEphemeralSession,
  CHILD_PROGRESS_HREF,
  GUEST_SIGNUP_HREF,
  shouldCallCompleteApi,
} from "@/lib/practice/guest-session";

describe("shouldCallCompleteApi", () => {
  it("returns false for guest mode", () => {
    expect(shouldCallCompleteApi("guest")).toBe(false);
  });

  it("returns true for child mode", () => {
    expect(shouldCallCompleteApi("child")).toBe(true);
  });
});

describe("GUEST_SIGNUP_HREF", () => {
  it("points to signup without query params", () => {
    expect(GUEST_SIGNUP_HREF).toBe("/auth/signup");
    expect(GUEST_SIGNUP_HREF).not.toContain("?");
  });
});

describe("CHILD_PROGRESS_HREF", () => {
  it("points to the child progress page", () => {
    expect(CHILD_PROGRESS_HREF).toBe("/progress");
  });
});

describe("buildEphemeralSession", () => {
  it("returns score, duration_seconds, and completed_at", () => {
    const completedAt = "2026-07-12T12:00:00.000Z";
    expect(buildEphemeralSession(5, 120, completedAt)).toEqual({
      score: 5,
      duration_seconds: 120,
      completed_at: completedAt,
    });
  });
});
