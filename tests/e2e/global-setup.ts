import { execSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";

const READY_FILE = resolve(import.meta.dirname, ".e2e-ready");

export default function globalSetup(): void {
  try {
    execSync("npx vitest run tests/e2e-setup-seed.test.ts", {
      cwd: process.cwd(),
      stdio: "pipe",
      encoding: "utf8",
    });
    writeFileSync(READY_FILE, "1", "utf8");
  } catch (error) {
    const stderr =
      error instanceof Error && "stderr" in error && typeof error.stderr === "string" ? error.stderr : undefined;
    if (stderr) {
      console.error(stderr);
    }
    writeFileSync(READY_FILE, "0", "utf8");
  }
}
