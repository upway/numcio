import { describe, expect, it } from "vitest";

import {
  avatarIdSchema,
  childSignInSchema,
  childSignUpSchema,
  picturePasswordSchema,
  usernameSchema,
} from "@/lib/validators/child-auth";

const validSlugs = {
  fruit_slug: "apple",
  animal_slug: "dog",
  food_slug: "pizza",
};

describe("usernameSchema", () => {
  it("accepts a valid lowercase alphanumeric username", () => {
    expect(usernameSchema.safeParse("testuser").success).toBe(true);
  });

  it("trims and lowercases before validation", () => {
    expect(usernameSchema.safeParse("  TestUser99  ").success).toBe(true);
    expect(usernameSchema.parse("  TestUser99  ")).toBe("testuser99");
  });

  it("accepts usernames at the 4- and 20-character bounds", () => {
    expect(usernameSchema.safeParse("abcd").success).toBe(true);
    expect(usernameSchema.safeParse("a".repeat(20)).success).toBe(true);
  });

  it("rejects a username shorter than 4 characters", () => {
    const result = usernameSchema.safeParse("abc");
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0]?.message).toBe("Pick a name with 4–20 letters and numbers only.");
    }
  });

  it("rejects a username longer than 20 characters", () => {
    const result = usernameSchema.safeParse("a".repeat(21));
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0]?.message).toBe("Pick a name with 4–20 letters and numbers only.");
    }
  });

  it("rejects non-alphanumeric characters", () => {
    const result = usernameSchema.safeParse("test-user");
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0]?.message).toBe("Pick a name with 4–20 letters and numbers only.");
    }
  });
});

describe("picturePasswordSchema", () => {
  it("accepts valid picture slugs", () => {
    expect(picturePasswordSchema.safeParse(validSlugs).success).toBe(true);
  });

  it("trims and lowercases slug values", () => {
    const parsed = picturePasswordSchema.parse({
      fruit_slug: " Apple ",
      animal_slug: "DOG",
      food_slug: "Pizza",
    });
    expect(parsed).toEqual(validSlugs);
  });

  it("rejects an empty slug", () => {
    const result = picturePasswordSchema.safeParse({
      ...validSlugs,
      animal_slug: "",
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0]?.message).toBe("Pick one picture from each row.");
    }
  });
});

describe("avatarIdSchema", () => {
  it("coerces a form string to a positive integer", () => {
    expect(avatarIdSchema.parse("1")).toBe(1);
  });

  it("rejects zero", () => {
    const result = avatarIdSchema.safeParse(0);
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0]?.message).toBe("Pick an avatar.");
    }
  });

  it("rejects negative numbers", () => {
    const result = avatarIdSchema.safeParse(-1);
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0]?.message).toBe("Pick an avatar.");
    }
  });
});

describe("childSignUpSchema", () => {
  const validSignUp = {
    username: "newkid",
    ...validSlugs,
    avatar_id: "1",
  };

  it("accepts a complete valid signup payload", () => {
    const result = childSignUpSchema.safeParse(validSignUp);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data).toEqual({
        username: "newkid",
        ...validSlugs,
        avatar_id: 1,
      });
    }
  });

  it("rejects an invalid username", () => {
    const result = childSignUpSchema.safeParse({ ...validSignUp, username: "ab" });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0]?.message).toBe("Pick a name with 4–20 letters and numbers only.");
    }
  });

  it("rejects a missing picture slug", () => {
    const result = childSignUpSchema.safeParse({ ...validSignUp, food_slug: "" });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0]?.message).toBe("Pick one picture from each row.");
    }
  });

  it("rejects an invalid avatar id", () => {
    const result = childSignUpSchema.safeParse({ ...validSignUp, avatar_id: "0" });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0]?.message).toBe("Pick an avatar.");
    }
  });
});

describe("childSignInSchema", () => {
  const validSignIn = {
    username: "kid123",
    ...validSlugs,
  };

  it("accepts a complete valid sign-in payload", () => {
    expect(childSignInSchema.safeParse(validSignIn).success).toBe(true);
  });

  it("rejects an invalid username", () => {
    const result = childSignInSchema.safeParse({ ...validSignIn, username: "!!!" });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0]?.message).toBe("Pick a name with 4–20 letters and numbers only.");
    }
  });

  it("rejects a missing picture slug", () => {
    const result = childSignInSchema.safeParse({ ...validSignIn, fruit_slug: "   " });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0]?.message).toBe("Pick one picture from each row.");
    }
  });
});
