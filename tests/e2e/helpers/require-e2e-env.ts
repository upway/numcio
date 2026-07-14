import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

const READY_FILE = resolve(import.meta.dirname, "..", ".e2e-ready");

export const E2E_SKIP_MESSAGE = "Start local Supabase: npx supabase start && npx supabase db reset";

/** True when global setup seeded local Supabase successfully. */
export function isE2eReady(): boolean {
  if (!existsSync(READY_FILE)) {
    return false;
  }

  return readFileSync(READY_FILE, "utf8").trim() === "1";
}

export function e2eSkipReason(): string {
  return E2E_SKIP_MESSAGE;
}
