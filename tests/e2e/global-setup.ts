import { execSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const READY_FILE = resolve(import.meta.dirname, ".e2e-ready");

function shouldSkipSeed(): boolean {
  return process.env.E2E_SKIP_SEED?.trim() === "1";
}

function cleanChildEnv(): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = {};
  for (const [key, value] of Object.entries(process.env)) {
    if (key.startsWith("VITEST") || key.startsWith("PLAYWRIGHT") || key === "TEST") {
      continue;
    }
    if (value !== undefined) {
      env[key] = value;
    }
  }
  return env;
}

function formatExecError(error: unknown): string {
  if (!(error instanceof Error) || !("stdout" in error) || !("stderr" in error)) {
    return error instanceof Error ? error.message : String(error);
  }

  const stdout = typeof error.stdout === "string" ? error.stdout.trim() : "";
  const stderr = typeof error.stderr === "string" ? error.stderr.trim() : "";
  return [stdout, stderr].filter(Boolean).join("\n");
}

export default function globalSetup(): void {
  if (shouldSkipSeed()) {
    if (isE2eReady()) {
      console.log("E2e global setup: skipping seed (E2E_SKIP_SEED=1).");
    } else {
      console.warn(
        "E2e global setup: E2E_SKIP_SEED=1 but database not seeded — run `npm run test:e2e:seed` first. Tests will skip.",
      );
    }
    return;
  }

  console.log("E2e global setup: seeding database (may take ~30–60s on db reset)...");
  try {
    execSync("npm run test:e2e:seed", {
      cwd: process.cwd(),
      stdio: "inherit",
      env: cleanChildEnv(),
    });
    writeFileSync(READY_FILE, "1", "utf8");
    console.log("E2e global setup: seed complete.");
  } catch (error) {
    console.error("E2e global setup failed:\n", formatExecError(error));
    writeFileSync(READY_FILE, "0", "utf8");
  }
}

function isE2eReady(): boolean {
  return existsSync(READY_FILE) && readFileSync(READY_FILE, "utf8").trim() === "1";
}
