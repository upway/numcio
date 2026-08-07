#!/usr/bin/env node
/**
 * Config smoke for test-plan risk #6 — zero network to prod.
 * Asserts env/doc/schema surfaces stay aligned for test-to-prod promotion.
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
let failed = false;

function fail(message) {
  console.error(`FAIL: ${message}`);
  failed = true;
}

function read(relPath) {
  const path = resolve(root, relPath);
  if (!existsSync(path)) {
    fail(`missing file ${relPath}`);
    return "";
  }
  return readFileSync(path, "utf8");
}

const REQUIRED_ENV = ["SUPABASE_URL", "SUPABASE_KEY", "SUPABASE_SERVICE_ROLE_KEY", "AUTH_PEPPER"];

/** Documented optional runtime keys — must appear in example/schema/deploy-plan; not required at build. */
const DOCUMENTED_OPTIONAL_ENV = [
  "SENTRY_DSN",
  "SENTRY_ENVIRONMENT",
  "PUBLIC_SENTRY_DSN",
  "PUBLIC_SENTRY_ENVIRONMENT",
];

const EXPECTED_MIGRATIONS = [
  "20260627120000_child_domain_schema.sql",
  "20260708120000_guest_practice_anon_select.sql",
  "20260807120000_practice_sessions_wrong_count.sql",
];

const ALL_DOCUMENTED_ENV = [...REQUIRED_ENV, ...DOCUMENTED_OPTIONAL_ENV];

// A) .env.example documents all runtime secrets + optional Sentry keys
const example = read(".env.example");
for (const key of ALL_DOCUMENTED_ENV) {
  if (!example.includes(`${key}=`)) {
    fail(`.env.example missing ${key}=`);
  }
}

// B) Astro env schema mentions the same keys
const astro = read("astro.config.mjs");
for (const key of ALL_DOCUMENTED_ENV) {
  if (!astro.includes(key)) {
    fail(`astro.config.mjs schema missing ${key}`);
  }
}

// C) Migration allowlist — schema assumptions explicit
const migDir = resolve(root, "supabase/migrations");
const onDisk = existsSync(migDir)
  ? readdirSync(migDir)
      .filter((f) => f.endsWith(".sql"))
      .sort()
  : [];

for (const file of EXPECTED_MIGRATIONS) {
  if (!onDisk.includes(file)) {
    fail(`missing migration ${file}`);
  }
}

const unexpected = onDisk.filter((f) => !EXPECTED_MIGRATIONS.includes(f));
if (unexpected.length) {
  fail(
    `new migrations not in config-smoke allowlist (update scripts/config-smoke.mjs EXPECTED_MIGRATIONS): ${unexpected.join(", ")}`,
  );
}

if (!existsSync(resolve(root, "supabase/seed.sql"))) {
  fail("missing supabase/seed.sql");
}

// D) Deploy-plan: secrets + Sentry ops names + hosted migration apply before Worker promote
const deployPlan = read("context/deployment/deploy-plan.md");
for (const key of ALL_DOCUMENTED_ENV) {
  if (!deployPlan.includes(key)) {
    fail(`deploy-plan.md missing secret name ${key}`);
  }
}

if (!/hosted migration|db push|apply migrations.*hosted|migrations.*before.*(?:Worker|deploy)/i.test(deployPlan)) {
  fail("deploy-plan.md must document hosted migration apply (db push) before Worker promote");
}

if (failed) {
  console.error("config-smoke FAILED");
  process.exit(1);
}

console.log("config-smoke OK", {
  envKeys: REQUIRED_ENV.length,
  optionalEnvKeys: DOCUMENTED_OPTIONAL_ENV.length,
  migrations: onDisk,
});
