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
