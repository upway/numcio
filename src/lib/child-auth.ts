import { createHmac } from "node:crypto";
import bcrypt from "bcryptjs";
import { AUTH_PEPPER } from "astro:env/server";
import { createAdminClient } from "@/lib/supabase-admin";

const BCRYPT_COST = 10;
/**
 * Must be a publicly resolvable domain — hosted Supabase Auth rejects reserved
 * / test TLDs (e.g. `.local`) with `email_address_invalid`. Local GoTrue is
 * lenient, which is why `@numcio.local` worked in Docker but not production.
 * No mail is sent (admin createUser uses email_confirm: true).
 */
const SYNTHETIC_EMAIL_DOMAIN = "numcio.adam-sadowski.workers.dev";
const MIN_PEPPER_LENGTH = 32;

/**
 * Whether AUTH_PEPPER is present and strong enough to key the internal-password
 * derivation. Without it the dual-secret model collapses, so callers must
 * refuse auth rather than degrade silently.
 */
export function isAuthPepperConfigured(): boolean {
  return Boolean(AUTH_PEPPER && AUTH_PEPPER.length >= MIN_PEPPER_LENGTH);
}

/** Synthetic email used as the Supabase Auth identifier for a child username. */
export function syntheticEmail(username: string): string {
  return `${username.trim().toLowerCase()}@${SYNTHETIC_EMAIL_DOMAIN}`;
}

/** Canonical, order-stable representation of the three picture-password picks. */
export function canonicalTriple(fruitSlug: string, animalSlug: string, foodSlug: string): string {
  return [fruitSlug, animalSlug, foodSlug].map((s) => s.trim().toLowerCase()).join("|");
}

/** Hash the canonical picture-password triple with bcrypt. */
export function hashPicturePassword(triple: string): Promise<string> {
  return bcrypt.hash(triple, BCRYPT_COST);
}

/** Verify a canonical picture-password triple against a stored bcrypt hash. */
export function verifyPicturePassword(triple: string, hash: string): Promise<boolean> {
  return bcrypt.compare(triple, hash);
}

/**
 * Derive the internal Supabase Auth password from the username, keyed by
 * AUTH_PEPPER. This is a server-side secret never shown to or stored for the
 * child — the same derivation runs at signup and login so `signInWithPassword`
 * succeeds after the picture password is verified.
 */
export function deriveInternalPassword(username: string): string {
  const pepper = AUTH_PEPPER;
  if (!pepper || pepper.length < MIN_PEPPER_LENGTH) {
    // Fail closed: an empty/weak pepper makes the derived password guessable
    // from the public username, bypassing the picture password entirely.
    throw new Error("AUTH_PEPPER is unset or shorter than 32 characters.");
  }
  return createHmac("sha256", pepper).update(username.trim().toLowerCase()).digest("base64url");
}

/**
 * Look up a child by username via the service-role client (bypasses RLS, which
 * blocks pre-session reads). Selects only `id` and `password_hash` — never the
 * full row into request scope. Returns null when the admin client is
 * unconfigured or no match exists.
 */
export async function lookupChildByUsername(username: string): Promise<{ id: string; password_hash: string } | null> {
  const admin = createAdminClient();
  if (!admin) {
    return null;
  }

  const { data, error } = await admin
    .from("child_profiles")
    .select("id, password_hash")
    .eq("username", username.trim().toLowerCase())
    .maybeSingle();

  if (error || !data) {
    return null;
  }

  return data;
}
