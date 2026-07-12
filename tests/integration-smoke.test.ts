import { beforeAll, describe, expect, it } from "vitest";

import { CHILD_A_PICTURES, CHILD_A_USERNAME, CHILD_B_USERNAME } from "./fixtures/constants";
import { isSupabaseAvailable, SUPABASE_SKIP_MESSAGE } from "./helpers/require-supabase";
import { getSeededChildren, setupIntegration, signInChild } from "./setup/integration";

const supabaseUp = await isSupabaseAvailable();

describe("integration prerequisites", () => {
  it("documents skip message when Supabase is unavailable", () => {
    if (!supabaseUp) {
      expect(SUPABASE_SKIP_MESSAGE).toBe("Start local Supabase: npx supabase start && npx supabase db reset");
    }

    expect(SUPABASE_SKIP_MESSAGE).toContain("npx supabase start");
  });
});

describe.skipIf(!supabaseUp)("integration infrastructure", () => {
  beforeAll(async () => {
    await setupIntegration();
  }, 120_000);

  it("seeds two child profiles", () => {
    const { childA, childB } = getSeededChildren();

    expect(childA.username).toBe(CHILD_A_USERNAME);
    expect(childB.username).toBe(CHILD_B_USERNAME);
    expect(childA.id).toMatch(/^[0-9a-f-]{36}$/i);
    expect(childB.id).toMatch(/^[0-9a-f-]{36}$/i);
    expect(childA.id).not.toBe(childB.id);
  });

  it("sign-in helper returns session cookies", async () => {
    const cookies = await signInChild(CHILD_A_USERNAME, CHILD_A_PICTURES);

    expect(cookies.length).toBeGreaterThan(0);
    expect(cookies).toMatch(/=/);
  });
});
