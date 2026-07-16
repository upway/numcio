import { existsSync, unlinkSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const COMPLETE_FILE = resolve(import.meta.dirname, "..", ".test-complete");

/** Signal to the Playwright runner that assertions finished (Windows teardown workaround). */
export function markE2eTestComplete(): void {
  writeFileSync(COMPLETE_FILE, Date.now().toString(), "utf8");
}

export function clearE2eTestComplete(): void {
  if (existsSync(COMPLETE_FILE)) {
    unlinkSync(COMPLETE_FILE);
  }
}

export function e2eTestCompleteFile(): string {
  return COMPLETE_FILE;
}
