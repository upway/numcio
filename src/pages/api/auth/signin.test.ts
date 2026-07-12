import { beforeAll, describe, expect, it } from "vitest";

import {
  CHILD_A_PICTURES,
  CHILD_A_USERNAME,
  GENERIC_ERROR,
} from "../../../../tests/fixtures/constants";
import { extractCookies, parseRedirectError, postForm } from "../../../../tests/helpers/container";
import { isSupabaseAvailable } from "../../../../tests/helpers/require-supabase";
import { setupIntegration } from "../../../../tests/setup/integration";
import * as signinEndpoint from "./signin";

const supabaseUp = await isSupabaseAvailable();

function signInForm(username: string, pictures: { fruit_slug: string; animal_slug: string; food_slug: string }) {
  const formData = new FormData();
  formData.set("username", username);
  formData.set("fruit_slug", pictures.fruit_slug);
  formData.set("animal_slug", pictures.animal_slug);
  formData.set("food_slug", pictures.food_slug);
  return formData;
}

describe.skipIf(!supabaseUp)("POST /api/auth/signin", () => {
  beforeAll(async () => {
    await setupIntegration();
  }, 120_000);

  it("returns generic error for unknown username", async () => {
    const response = await postForm(
      signinEndpoint,
      signInForm("nouser", CHILD_A_PICTURES),
      undefined,
      "/api/auth/signin",
    );

    expect(response.status).toBe(302);
    expect(parseRedirectError(response)).toBe(GENERIC_ERROR);
  });

  it("returns the same generic error for wrong picture password", async () => {
    const response = await postForm(
      signinEndpoint,
      signInForm(CHILD_A_USERNAME, {
        fruit_slug: "banana",
        animal_slug: "dog",
        food_slug: "pizza",
      }),
      undefined,
      "/api/auth/signin",
    );

    expect(response.status).toBe(302);
    expect(parseRedirectError(response)).toBe(GENERIC_ERROR);
  });

  it("returns byte-identical error for unknown user vs wrong password", async () => {
    const unknownResponse = await postForm(
      signinEndpoint,
      signInForm("nouser", CHILD_A_PICTURES),
      undefined,
      "/api/auth/signin",
    );
    const wrongPasswordResponse = await postForm(
      signinEndpoint,
      signInForm(CHILD_A_USERNAME, {
        fruit_slug: "banana",
        animal_slug: "dog",
        food_slug: "pizza",
      }),
      undefined,
      "/api/auth/signin",
    );

    const unknownError = parseRedirectError(unknownResponse);
    const wrongPasswordError = parseRedirectError(wrongPasswordResponse);

    expect(unknownError).toBe(GENERIC_ERROR);
    expect(wrongPasswordError).toBe(GENERIC_ERROR);
    expect(unknownError).toBe(wrongPasswordError);
  });

  it("redirects to /practice with session cookie on valid credentials", async () => {
    const response = await postForm(
      signinEndpoint,
      signInForm(CHILD_A_USERNAME, CHILD_A_PICTURES),
      undefined,
      "/api/auth/signin",
    );

    expect(response.status).toBe(302);
    expect(response.headers.get("Location")).toMatch(/\/practice$/);

    const cookies = extractCookies(response);
    expect(cookies.length).toBeGreaterThan(0);
    expect(parseRedirectError(response)).toBeNull();
  });
});
