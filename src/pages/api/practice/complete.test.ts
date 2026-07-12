import { createServerClient, parseCookieHeader } from "@supabase/ssr";
import { beforeAll, describe, expect, it } from "vitest";
import { SUPABASE_KEY, SUPABASE_URL } from "astro:env/server";

import type { Database } from "@/lib/database.types";

import {
  CHILD_A_PICTURES,
  CHILD_A_USERNAME,
  PRACTICE_SET_ID,
} from "../../../../tests/fixtures/constants";
import { postJson } from "../../../../tests/helpers/container";
import { isSupabaseAvailable } from "../../../../tests/helpers/require-supabase";
import { getSeededChildren, setupIntegration, signInChild } from "../../../../tests/setup/integration";
import * as completeEndpoint from "./complete";

const supabaseUp = await isSupabaseAvailable();

const VALID_BODY = {
  practice_set_id: PRACTICE_SET_ID,
  score: 8,
  duration_seconds: 120,
};

function createSsrClientFromCookies(cookieHeader: string) {
  return createServerClient<Database>(SUPABASE_URL, SUPABASE_KEY, {
    cookies: {
      getAll() {
        return parseCookieHeader(cookieHeader).map(({ name, value }) => ({
          name,
          value: value ?? "",
        }));
      },
      setAll() {},
    },
  });
}

describe.skipIf(!supabaseUp)("POST /api/practice/complete", () => {
  beforeAll(async () => {
    await setupIntegration();
  }, 120_000);

  it("returns 401 JSON when unauthenticated", async () => {
    const response = await postJson(completeEndpoint, VALID_BODY, undefined, "/api/practice/complete");

    expect(response.status).toBe(401);
    await expect(response.json()).resolves.toEqual({ error: "Unauthorized" });
  });

  it("returns 200 with session when authenticated as child A", async () => {
    const cookies = await signInChild(CHILD_A_USERNAME, CHILD_A_PICTURES);
    const response = await postJson(completeEndpoint, VALID_BODY, cookies, "/api/practice/complete");

    expect(response.status).toBe(200);

    const body = (await response.json()) as {
      ok: boolean;
      session: { score: number; duration_seconds: number; completed_at: string };
    };

    expect(body.ok).toBe(true);
    expect(body.session.score).toBe(VALID_BODY.score);
    expect(body.session.duration_seconds).toBe(VALID_BODY.duration_seconds);
    expect(body.session.completed_at).toBeTruthy();
  });

  it("blocks cross-user insert via RLS when authenticated as child A", async () => {
    const cookies = await signInChild(CHILD_A_USERNAME, CHILD_A_PICTURES);
    const { childB } = getSeededChildren();
    const client = createSsrClientFromCookies(cookies);

    const { data, error } = await client
      .from("practice_sessions")
      .insert({
        child_id: childB.id,
        practice_set_id: PRACTICE_SET_ID,
        score: 5,
        duration_seconds: 60,
      })
      .select("id");

    expect(data ?? []).toHaveLength(0);
    expect(error).toBeTruthy();
  });
});
