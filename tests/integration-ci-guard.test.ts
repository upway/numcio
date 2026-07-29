/**
 * Fail closed in CI when local Supabase is unavailable.
 * Locally, integration suites still use describe.skipIf(!supabaseUp).
 */
import { isSupabaseAvailable, SUPABASE_SKIP_MESSAGE } from "./helpers/require-supabase";

const supabaseUp = await isSupabaseAvailable();

if (process.env.CI === "true" && !supabaseUp) {
  throw new Error(
    `CI requires local Supabase for integration tests. ${SUPABASE_SKIP_MESSAGE}`,
  );
}
