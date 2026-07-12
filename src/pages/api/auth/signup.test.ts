import { beforeAll, describe, expect, it } from "vitest";

import {
  CHILD_A_AVATAR_ID,
  CHILD_A_PICTURES,
  CHILD_A_USERNAME,
} from "../../../../tests/fixtures/constants";
import { extractCookies, parseRedirectError, postForm } from "../../../../tests/helpers/container";
import { isSupabaseAvailable } from "../../../../tests/helpers/require-supabase";
import { setupIntegration } from "../../../../tests/setup/integration";
import * as signupEndpoint from "./signup";

const supabaseUp = await isSupabaseAvailable();

const NEW_USERNAME = "testc";

function signUpForm(
  username: string,
  pictures: { fruit_slug: string; animal_slug: string; food_slug: string },
  avatarId: number,
) {
  const formData = new FormData();
  formData.set("username", username);
  formData.set("fruit_slug", pictures.fruit_slug);
  formData.set("animal_slug", pictures.animal_slug);
  formData.set("food_slug", pictures.food_slug);
  formData.set("avatar_id", String(avatarId));
  return formData;
}

describe.skipIf(!supabaseUp)("POST /api/auth/signup", () => {
  beforeAll(async () => {
    await setupIntegration();
  }, 120_000);

  it("redirects with validation message for invalid picture slug combo", async () => {
    const response = await postForm(
      signupEndpoint,
      signUpForm(NEW_USERNAME, { fruit_slug: "apple", animal_slug: "apple", food_slug: "apple" }, CHILD_A_AVATAR_ID),
      undefined,
      "/api/auth/signup",
    );

    expect(response.status).toBe(302);
    expect(parseRedirectError(response)).toBe("Those pictures aren't valid. Try again.");
  });

  it("redirects with taken-username message for duplicate username", async () => {
    const response = await postForm(
      signupEndpoint,
      signUpForm(CHILD_A_USERNAME, CHILD_A_PICTURES, CHILD_A_AVATAR_ID),
      undefined,
      "/api/auth/signup",
    );

    expect(response.status).toBe(302);
    expect(parseRedirectError(response)).toBe("That name is already taken. Pick another.");
  });

  it("redirects to /practice on valid new username", async () => {
    const response = await postForm(
      signupEndpoint,
      signUpForm(NEW_USERNAME, CHILD_A_PICTURES, CHILD_A_AVATAR_ID),
      undefined,
      "/api/auth/signup",
    );

    expect(response.status).toBe(302);
    expect(response.headers.get("Location")).toMatch(/\/practice$/);

    const cookies = extractCookies(response);
    expect(cookies.length).toBeGreaterThan(0);
    expect(parseRedirectError(response)).toBeNull();
  });
});
