import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

import { setGetEnv } from "astro/env/setup";

/** Mirrors Vite loadEnv("test") without importing vite (SSR prebundle breaks Vitest). */
export function parseEnvFile(path: string): Record<string, string> {
  const result: Record<string, string> = {};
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

/** Load `.env.test` / `.env.test.local` and wire Astro's secret resolver for tests. */
export function applyTestEnv(root = process.cwd()): void {
  const env = {
    ...parseEnvFile(resolve(root, ".env.test")),
    ...parseEnvFile(resolve(root, ".env.test.local")),
  };

  setGetEnv((key) => env[key] ?? process.env[key]);
}
