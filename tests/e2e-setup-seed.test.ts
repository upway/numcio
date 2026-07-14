import { describe, expect, it } from "vitest";

import { isSupabaseAvailable } from "./helpers/require-supabase";
import { setupIntegration } from "./setup/integration";

/** Invoked by Playwright globalSetup via Vitest — seeds DB with Astro env wired. */
describe("e2e database seed", () => {
  it("prepares fixture data for playwright", async () => {
    if (!(await isSupabaseAvailable())) {
      throw new Error("Start local Supabase: npx supabase start && npx supabase db reset");
    }

    const seeded = await setupIntegration();
    expect(seeded.childA.username).toBe("testa");
  }, 120_000);
});
