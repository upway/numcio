import { describe, expect, it } from "vitest";

import { usernameSchema } from "@/lib/validators/child-auth";

describe("usernameSchema", () => {
  it("accepts a valid lowercase alphanumeric username", () => {
    expect(usernameSchema.safeParse("testuser").success).toBe(true);
  });

  it("rejects a username shorter than 4 characters", () => {
    const result = usernameSchema.safeParse("abc");
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0]?.message).toBe("Pick a name with 4–20 letters and numbers only.");
    }
  });
});
