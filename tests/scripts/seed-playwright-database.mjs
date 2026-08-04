import { createHmac } from "node:crypto";
import { execSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

import bcrypt from "bcryptjs";
import { createClient } from "@supabase/supabase-js";

const SKIP_MESSAGE = "Start local Supabase: npx supabase start && npx supabase db reset";
const LOCAL_HOSTNAMES = new Set(["127.0.0.1", "localhost", "[::1]"]);
const MIN_PEPPER_LENGTH = 32;
const BCRYPT_COST = 10;
const SYNTHETIC_EMAIL_DOMAIN = "numcio.adam-sadowski.workers.dev";
const CREATE_USER_ATTEMPTS = 5;
const CREATE_USER_BASE_DELAY_MS = 400;
const AUTH_READY_TIMEOUT_MS = 60_000;
const AUTH_READY_POLL_MS = 750;
/** Keep in sync with tests/fixtures/constants.ts (PRACTICE_SET_IDS). */
const PRACTICE_SET_IDS = [
  "a0000000-0000-4000-8000-000000000001",
  "a0000000-0000-4000-8000-000000000002",
  "a0000000-0000-4000-8000-000000000003",
];

const CHILDREN = [
  {
    username: "testa",
    pictures: { fruit_slug: "apple", animal_slug: "dog", food_slug: "pizza" },
    avatarId: 1,
  },
  {
    username: "testb",
    pictures: { fruit_slug: "banana", animal_slug: "cat", food_slug: "bread" },
    avatarId: 2,
  },
];

function parseEnvFile(path) {
  const result = {};
  if (!existsSync(path)) return result;

  for (const line of readFileSync(path, "utf8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    result[trimmed.slice(0, eq)] = trimmed.slice(eq + 1);
  }

  return result;
}

function loadTestEnv(root = process.cwd()) {
  return {
    ...parseEnvFile(resolve(root, ".env.test")),
    ...parseEnvFile(resolve(root, ".env.test.local")),
    ...process.env,
  };
}

function isLocalSupabaseUrl(url) {
  try {
    return LOCAL_HOSTNAMES.has(new URL(url).hostname);
  } catch {
    return false;
  }
}

function canonicalTriple(fruitSlug, animalSlug, foodSlug) {
  return [fruitSlug, animalSlug, foodSlug].map((s) => s.trim().toLowerCase()).join("|");
}

function syntheticEmail(username) {
  return `${username.trim().toLowerCase()}@${SYNTHETIC_EMAIL_DOMAIN}`;
}

function deriveInternalPassword(username, pepper) {
  if (!pepper || pepper.length < MIN_PEPPER_LENGTH) {
    throw new Error("AUTH_PEPPER is unset or shorter than 32 characters.");
  }
  return createHmac("sha256", pepper).update(username.trim().toLowerCase()).digest("base64url");
}

async function hashPicturePassword(triple) {
  return bcrypt.hash(triple, BCRYPT_COST);
}

async function isSupabaseReachable(url, key) {
  try {
    const response = await fetch(`${url}/rest/v1/`, {
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
      },
    });
    return response.ok || response.status === 404;
  } catch {
    return false;
  }
}

function sleep(ms) {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function formatAuthError(error) {
  if (error == null) return "(empty)";
  if (typeof error === "string") return error;
  if (error instanceof Error && error.message) return error.message;
  if (typeof error.message === "string" && error.message) return error.message;
  try {
    const json = JSON.stringify(error);
    return !json || json === "{}" ? "(empty AuthError object)" : json;
  } catch {
    return "(unserializable AuthError)";
  }
}

/** GoTrue can briefly reject admin calls right after `supabase db reset`. */
async function waitForAuthAdmin(admin, timeoutMs = AUTH_READY_TIMEOUT_MS) {
  const started = Date.now();
  let lastError;

  while (Date.now() - started < timeoutMs) {
    const { error } = await admin.auth.admin.listUsers({ page: 1, perPage: 1 });
    if (!error) return;
    lastError = error;
    await sleep(AUTH_READY_POLL_MS);
  }

  throw new Error(`Auth admin API not ready after db reset: ${formatAuthError(lastError)}`);
}

function resetDatabase() {
  execSync("npx supabase db reset", {
    cwd: process.cwd(),
    encoding: "utf8",
    stdio: "pipe",
  });
}

async function deleteChildByUsername(admin, username) {
  const { data } = await admin.from("child_profiles").select("id").eq("username", username).maybeSingle();
  if (data?.id) {
    await admin.auth.admin.deleteUser(data.id);
  }
}

async function createAuthUser(admin, username, pepper) {
  let lastError;

  for (let attempt = 1; attempt <= CREATE_USER_ATTEMPTS; attempt++) {
    const { data, error } = await admin.auth.admin.createUser({
      email: syntheticEmail(username),
      password: deriveInternalPassword(username, pepper),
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

async function createChild(admin, username, pictures, avatarId, pepper) {
  const passwordHash = await hashPicturePassword(
    canonicalTriple(pictures.fruit_slug, pictures.animal_slug, pictures.food_slug),
  );

  const userData = await createAuthUser(admin, username, pepper);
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

const MIN_PROBLEMS_PER_SET = 25;

async function verifyCatalogSeed(admin) {
  const { data, error } = await admin.from("practice_sets").select("id").in("id", PRACTICE_SET_IDS);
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
    .in("practice_set_id", PRACTICE_SET_IDS);

  if (problemsError) {
    throw new Error(`Catalog seed problem check failed: ${problemsError.message}`);
  }

  const counts = new Map();
  for (const row of problems ?? []) {
    counts.set(row.practice_set_id, (counts.get(row.practice_set_id) ?? 0) + 1);
  }

  const thin = PRACTICE_SET_IDS.filter((id) => (counts.get(id) ?? 0) < MIN_PROBLEMS_PER_SET);
  if (thin.length > 0) {
    const detail = thin.map((id) => `${id}=${counts.get(id) ?? 0}`).join(", ");
    throw new Error(`Catalog seed thin problem pool(s) (need ≥${MIN_PROBLEMS_PER_SET}): ${detail}.`);
  }
}

async function main() {
  const env = loadTestEnv();
  const url = env.SUPABASE_URL;
  const key = env.SUPABASE_KEY;
  const serviceRoleKey = env.SUPABASE_SERVICE_ROLE_KEY;
  const pepper = env.AUTH_PEPPER;

  if (!url || !key || !serviceRoleKey || !pepper || pepper.length < MIN_PEPPER_LENGTH) {
    throw new Error(SKIP_MESSAGE);
  }

  if (!isLocalSupabaseUrl(url)) {
    throw new Error(`Playwright seed requires local Supabase. Refusing remote URL: ${url}`);
  }

  if (!(await isSupabaseReachable(url, key))) {
    throw new Error(SKIP_MESSAGE);
  }

  if (process.env.E2E_SKIP_DB_RESET === "1") {
    console.log("Skipping db reset (E2E_SKIP_DB_RESET=1) — re-seeding fixture children only.");
  } else {
    console.log("Resetting local database...");
    resetDatabase();
  }

  console.log("Seeding fixture children (testa, testb)...");

  const admin = createClient(url, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  await waitForAuthAdmin(admin);

  for (const child of CHILDREN) {
    await deleteChildByUsername(admin, child.username);
  }

  for (const child of CHILDREN) {
    await createChild(admin, child.username, child.pictures, child.avatarId, pepper);
  }

  await verifyCatalogSeed(admin);
  console.log("Playwright seed complete.");
}

main().catch((error) => {
  const message = error instanceof Error ? error.message : String(error);
  console.error(message);
  process.exit(1);
});
