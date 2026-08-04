import { execSync } from "node:child_process";

import { createAdminClient } from "@/lib/supabase-admin";
import * as signinEndpoint from "@/pages/api/auth/signin";

import { PRACTICE_SET_IDS } from "../fixtures/constants";
import { seedTestChildren, type SeededChildren } from "../fixtures/seed-children";
import { extractCookies, parseRedirectError, postForm } from "../helpers/container";
import { requireSupabase } from "../helpers/require-supabase";

let seededChildren: SeededChildren | undefined;
let setupPromise: Promise<SeededChildren> | undefined;

/** Clear cached setup state — used by Playwright global seed between runs. */
export function resetIntegrationState(): void {
  seededChildren = undefined;
  setupPromise = undefined;
}

export function resetDatabase(): void {
  execSync("npx supabase db reset", {
    cwd: process.cwd(),
    encoding: "utf8",
    stdio: "pipe",
  });
}

/** Plan Phase 1: each tier has 25–40 problems; smoke fails if a pool is empty/partial. */
const MIN_PROBLEMS_PER_SET = 25;

async function verifyCatalogSeed(): Promise<void> {
  const admin = createAdminClient();
  if (!admin) {
    throw new Error("Admin client unavailable after database reset.");
  }

  const { data, error } = await admin
    .from("practice_sets")
    .select("id")
    .in("id", [...PRACTICE_SET_IDS]);

  const found = new Set((data ?? []).map((row) => row.id));
  const missing = PRACTICE_SET_IDS.filter((id) => !found.has(id));

  if (error || missing.length > 0) {
    throw new Error(
      `Catalog seed missing practice set(s): ${missing.join(", ") || "unknown"}${error ? ` (${error.message})` : ""}.`,
    );
  }

  const { data: problems, error: problemsError } = await admin
    .from("practice_problems")
    .select("practice_set_id")
    .in("practice_set_id", [...PRACTICE_SET_IDS]);

  if (problemsError) {
    throw new Error(`Catalog seed problem check failed: ${problemsError.message}`);
  }

  const counts = new Map<string, number>();
  for (const row of problems ?? []) {
    counts.set(row.practice_set_id, (counts.get(row.practice_set_id) ?? 0) + 1);
  }

  const thin = PRACTICE_SET_IDS.filter((id) => (counts.get(id) ?? 0) < MIN_PROBLEMS_PER_SET);
  if (thin.length > 0) {
    const detail = thin.map((id) => `${id}=${counts.get(id) ?? 0}`).join(", ");
    throw new Error(
      `Catalog seed thin problem pool(s) (need ≥${MIN_PROBLEMS_PER_SET}): ${detail}.`,
    );
  }
}

async function runSetup(): Promise<SeededChildren> {
  await requireSupabase();

  resetDatabase();

  const admin = createAdminClient();
  if (!admin) {
    throw new Error("Admin client unavailable — check SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.");
  }

  seededChildren = await seedTestChildren(admin);
  await verifyCatalogSeed();

  return seededChildren;
}

/** Reset DB, seed fixture children, and verify catalog data from `supabase/seed.sql`. */
export async function setupIntegration(): Promise<SeededChildren> {
  setupPromise ??= runSetup();
  return setupPromise;
}

export function getSeededChildren(): SeededChildren {
  if (!seededChildren) {
    throw new Error("Integration setup has not run — call setupIntegration() in beforeAll.");
  }

  return seededChildren;
}

interface PictureSlugs {
  fruit_slug: string;
  animal_slug: string;
  food_slug: string;
}

/** Sign in a fixture child via the sign-in API route and return a `Cookie` header value. */
export async function signInChild(username: string, pictures: PictureSlugs): Promise<string> {
  const formData = new FormData();
  formData.set("username", username);
  formData.set("fruit_slug", pictures.fruit_slug);
  formData.set("animal_slug", pictures.animal_slug);
  formData.set("food_slug", pictures.food_slug);

  const response = await postForm(signinEndpoint, formData, undefined, "/api/auth/signin");
  const cookies = extractCookies(response);

  if (!cookies) {
    const error = parseRedirectError(response);
    throw new Error(`Sign-in failed for "${username}": ${error ?? `HTTP ${response.status}`}`);
  }

  return cookies;
}
