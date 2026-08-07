import { beforeAll, describe, expect, it } from "vitest";

import { createAdminClient } from "@/lib/supabase-admin";

import { CHILD_A_PICTURES, CHILD_A_USERNAME, PRACTICE_SET_ID } from "../../../../tests/fixtures/constants";
import { postJson } from "../../../../tests/helpers/container";
import { isSupabaseAvailable } from "../../../../tests/helpers/require-supabase";
import { createSsrClientFromCookies } from "../../../../tests/helpers/ssr-client-from-cookies";
import { getSeededChildren, setupIntegration, signInChild } from "../../../../tests/setup/integration";
import * as completeEndpoint from "./complete";

async function countPracticeSessions(): Promise<number> {
  const admin = createAdminClient();
  if (!admin) {
    throw new Error("Admin client unavailable — check SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.");
  }

  const { count, error } = await admin.from("practice_sessions").select("*", { count: "exact", head: true });

  if (error) {
    throw error;
  }

  return count ?? 0;
}

const supabaseUp = await isSupabaseAvailable();

const VALID_BODY = {
  practice_set_id: PRACTICE_SET_ID,
  score: 8,
  wrong_count: 3,
  duration_seconds: 120,
};

describe.skipIf(!supabaseUp)("POST /api/practice/complete", () => {
  beforeAll(async () => {
    await setupIntegration();
  }, 120_000);

  it("returns 401 JSON when unauthenticated", async () => {
    const response = await postJson(completeEndpoint, VALID_BODY, undefined, "/api/practice/complete");

    expect(response.status).toBe(401);
    await expect(response.json()).resolves.toEqual({ error: "Unauthorized" });
  });

  it("does not insert a practice_sessions row when unauthenticated", async () => {
    const countBefore = await countPracticeSessions();

    const response = await postJson(completeEndpoint, VALID_BODY, undefined, "/api/practice/complete");

    expect(response.status).toBe(401);
    await expect(response.json()).resolves.toEqual({ error: "Unauthorized" });

    const countAfter = await countPracticeSessions();
    expect(countAfter).toBe(countBefore);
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

    const admin = createAdminClient();
    if (!admin) {
      throw new Error("Admin client unavailable — check SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.");
    }

    const { childA } = getSeededChildren();
    const { data: rows, error } = await admin
      .from("practice_sessions")
      .select("wrong_count")
      .eq("child_id", childA.id)
      .eq("score", VALID_BODY.score)
      .eq("duration_seconds", VALID_BODY.duration_seconds)
      .order("completed_at", { ascending: false })
      .limit(1);

    expect(error).toBeNull();
    expect(rows?.[0]?.wrong_count).toBe(VALID_BODY.wrong_count);
  });

  it("accepts score 0, wrong_count 0 and duration_seconds 1 at validation boundaries", async () => {
    const cookies = await signInChild(CHILD_A_USERNAME, CHILD_A_PICTURES);
    const body = {
      practice_set_id: PRACTICE_SET_ID,
      score: 0,
      wrong_count: 0,
      duration_seconds: 1,
    };

    const response = await postJson(completeEndpoint, body, cookies, "/api/practice/complete");

    expect(response.status).toBe(200);

    const json = (await response.json()) as {
      ok: boolean;
      session: { score: number; duration_seconds: number; completed_at: string };
    };

    expect(json.ok).toBe(true);
    expect(json.session.score).toBe(0);
    expect(json.session.duration_seconds).toBe(1);
    expect(json.session.completed_at).toBeTruthy();
  });

  it("rejects missing wrong_count", async () => {
    const cookies = await signInChild(CHILD_A_USERNAME, CHILD_A_PICTURES);
    const response = await postJson(
      completeEndpoint,
      {
        practice_set_id: PRACTICE_SET_ID,
        score: 0,
        duration_seconds: 1,
      },
      cookies,
      "/api/practice/complete",
    );

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({ error: "Invalid request" });
  });

  it("rejects negative wrong_count", async () => {
    const cookies = await signInChild(CHILD_A_USERNAME, CHILD_A_PICTURES);
    const response = await postJson(
      completeEndpoint,
      {
        practice_set_id: PRACTICE_SET_ID,
        score: 0,
        wrong_count: -1,
        duration_seconds: 1,
      },
      cookies,
      "/api/practice/complete",
    );

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({ error: "Invalid request" });
  });

  it("rejects duration_seconds below 1", async () => {
    const cookies = await signInChild(CHILD_A_USERNAME, CHILD_A_PICTURES);
    const response = await postJson(
      completeEndpoint,
      {
        practice_set_id: PRACTICE_SET_ID,
        score: 0,
        wrong_count: 0,
        duration_seconds: 0,
      },
      cookies,
      "/api/practice/complete",
    );

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({ error: "Invalid request" });
  });

  it("rejects an invalid practice_set_id", async () => {
    const cookies = await signInChild(CHILD_A_USERNAME, CHILD_A_PICTURES);
    const response = await postJson(
      completeEndpoint,
      {
        practice_set_id: "not-a-valid-uuid",
        score: 0,
        wrong_count: 0,
        duration_seconds: 1,
      },
      cookies,
      "/api/practice/complete",
    );

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({ error: "Invalid request" });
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
        wrong_count: 1,
        duration_seconds: 60,
      })
      .select("id");

    expect(data ?? []).toHaveLength(0);
    expect(error).toBeTruthy();
  });
});
