import { AUTH_PEPPER, SUPABASE_KEY, SUPABASE_SERVICE_ROLE_KEY, SUPABASE_URL } from "astro:env/server";

export const SUPABASE_SKIP_MESSAGE = "Start local Supabase: npx supabase start && npx supabase db reset";

const MIN_PEPPER_LENGTH = 32;

function hasRequiredEnv(): boolean {
  return Boolean(
    SUPABASE_URL && SUPABASE_KEY && SUPABASE_SERVICE_ROLE_KEY && AUTH_PEPPER && AUTH_PEPPER.length >= MIN_PEPPER_LENGTH,
  );
}

async function isSupabaseReachable(): Promise<boolean> {
  if (!SUPABASE_URL || !SUPABASE_KEY) {
    return false;
  }

  try {
    const response = await fetch(`${SUPABASE_URL}/rest/v1/`, {
      headers: {
        apikey: SUPABASE_KEY,
        Authorization: `Bearer ${SUPABASE_KEY}`,
      },
    });

    return response.ok || response.status === 404;
  } catch {
    return false;
  }
}

/** True when all four env vars are set and local Supabase responds. */
export async function isSupabaseAvailable(): Promise<boolean> {
  if (!hasRequiredEnv()) {
    return false;
  }

  return isSupabaseReachable();
}

/** Throw when integration prerequisites are missing — callers should skip tests. */
export async function requireSupabase(): Promise<void> {
  if (!hasRequiredEnv() || !(await isSupabaseReachable())) {
    throw new Error(SUPABASE_SKIP_MESSAGE);
  }
}
