import type { SupabaseClient } from "@supabase/supabase-js";

import { canonicalTriple, deriveInternalPassword, hashPicturePassword, syntheticEmail } from "@/lib/child-auth";
import type { Database } from "@/lib/database.types";

import {
  CHILD_A_AVATAR_ID,
  CHILD_A_PICTURES,
  CHILD_A_USERNAME,
  CHILD_B_AVATAR_ID,
  CHILD_B_PICTURES,
  CHILD_B_USERNAME,
} from "./constants";

type AdminClient = SupabaseClient<Database>;

export interface SeededChild {
  id: string;
  username: string;
}

export interface SeededChildren {
  childA: SeededChild;
  childB: SeededChild;
}

const CREATE_USER_ATTEMPTS = 5;
const CREATE_USER_BASE_DELAY_MS = 400;
const AUTH_READY_TIMEOUT_MS = 60_000;
const AUTH_READY_POLL_MS = 750;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function formatAuthError(error: unknown): string {
  if (error == null) return "(empty)";
  if (typeof error === "string") return error;

  if (error instanceof Error) {
    const withExtras = error as Error & { code?: unknown; status?: unknown; msg?: unknown };
    const parts: string[] = [];
    if (error.message) parts.push(error.message);
    if (typeof withExtras.msg === "string" && withExtras.msg) parts.push(withExtras.msg);
    if (typeof withExtras.code === "string" && withExtras.code) parts.push(withExtras.code);
    if (typeof withExtras.status === "number") parts.push(`status=${withExtras.status}`);
    if (parts.length > 0) return parts.join(" ");
  }

  try {
    const json = JSON.stringify(error);
    return !json || json === "{}" ? "(empty AuthError object)" : json;
  } catch {
    return "(unserializable AuthError)";
  }
}

/** GoTrue can briefly reject admin calls right after `supabase db reset`. */
export async function waitForAuthAdmin(admin: AdminClient, timeoutMs = AUTH_READY_TIMEOUT_MS): Promise<void> {
  const started = Date.now();
  let lastError: unknown;

  while (Date.now() - started < timeoutMs) {
    const { error } = await admin.auth.admin.listUsers({ page: 1, perPage: 1 });
    if (!error) return;
    lastError = error;
    await sleep(AUTH_READY_POLL_MS);
  }

  throw new Error(`Auth admin API not ready after db reset: ${formatAuthError(lastError)}`);
}

async function deleteChildByUsername(admin: AdminClient, username: string): Promise<void> {
  const { data } = await admin.from("child_profiles").select("id").eq("username", username).maybeSingle();

  if (data?.id) {
    await admin.auth.admin.deleteUser(data.id);
    return;
  }

  const email = syntheticEmail(username);
  const { data: listed } = await admin.auth.admin.listUsers({ page: 1, perPage: 200 });
  const orphan = listed.users.find((user) => user.email?.toLowerCase() === email);
  if (orphan) {
    await admin.auth.admin.deleteUser(orphan.id);
  }
}

async function createAuthUser(admin: AdminClient, username: string) {
  let lastError: unknown;

  for (let attempt = 1; attempt <= CREATE_USER_ATTEMPTS; attempt++) {
    const { data, error } = await admin.auth.admin.createUser({
      email: syntheticEmail(username),
      password: deriveInternalPassword(username),
      email_confirm: true,
    });

    if (!error) {
      return data;
    }

    lastError = error;
    if (attempt < CREATE_USER_ATTEMPTS) {
      await sleep(CREATE_USER_BASE_DELAY_MS * attempt);
    }
  }

  throw new Error(`Failed to create auth user "${username}": ${formatAuthError(lastError)}`);
}

async function createChild(
  admin: AdminClient,
  username: string,
  pictures: { fruit_slug: string; animal_slug: string; food_slug: string },
  avatarId: number,
): Promise<SeededChild> {
  const passwordHash = await hashPicturePassword(
    canonicalTriple(pictures.fruit_slug, pictures.animal_slug, pictures.food_slug),
  );

  const userData = await createAuthUser(admin, username);
  const { user } = userData;

  const { error: profileError } = await admin.from("child_profiles").insert({
    id: user.id,
    username,
    password_hash: passwordHash,
    avatar_id: avatarId,
  });

  if (profileError) {
    await admin.auth.admin.deleteUser(user.id);
    throw new Error(`Failed to create child profile "${username}": ${profileError.message}`);
  }

  return { id: user.id, username };
}

/**
 * Seed two fixture children using the same dual-secret model as production signup.
 * Idempotent: removes existing `testa` / `testb` profiles before insert.
 */
export async function seedTestChildren(admin: AdminClient): Promise<SeededChildren> {
  await waitForAuthAdmin(admin);
  await deleteChildByUsername(admin, CHILD_A_USERNAME);
  await deleteChildByUsername(admin, CHILD_B_USERNAME);

  const childA = await createChild(admin, CHILD_A_USERNAME, CHILD_A_PICTURES, CHILD_A_AVATAR_ID);
  const childB = await createChild(admin, CHILD_B_USERNAME, CHILD_B_PICTURES, CHILD_B_AVATAR_ID);

  return { childA, childB };
}
