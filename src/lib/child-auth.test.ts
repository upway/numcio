import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

import { setGetEnv } from "astro/env/setup";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

type ChildAuthModule = typeof import("@/lib/child-auth");

function restoreTestEnv(): void {
  const parseEnvFile = (path: string): Record<string, string> => {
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
  };

  const root = process.cwd();
  const env = {
    ...parseEnvFile(resolve(root, ".env.test")),
    ...parseEnvFile(resolve(root, ".env.test.local")),
  };

  setGetEnv((key) => env[key] ?? process.env[key]);
}

async function loadChildAuth(): Promise<ChildAuthModule> {
  return import("@/lib/child-auth");
}

describe("canonicalTriple", () => {
  let childAuth: ChildAuthModule;

  beforeAll(async () => {
    childAuth = await loadChildAuth();
  });

  it("normalizes slugs with trim, lowercase, and pipe join", () => {
    expect(childAuth.canonicalTriple(" Apple ", "DOG", "Pizza")).toBe("apple|dog|pizza");
  });
});

describe("isAuthPepperConfigured", () => {
  let childAuth: ChildAuthModule;

  beforeAll(async () => {
    childAuth = await loadChildAuth();
  });

  it("returns true when AUTH_PEPPER meets the 32-character minimum", () => {
    expect(childAuth.isAuthPepperConfigured()).toBe(true);
  });

  it("returns false when AUTH_PEPPER is shorter than 32 characters", async () => {
    vi.doMock("astro:env/server", () => ({
      AUTH_PEPPER: "too-short",
    }));
    vi.resetModules();

    const mod = await import("@/lib/child-auth");
    expect(mod.isAuthPepperConfigured()).toBe(false);
  });

  it("returns true at the exact 32-character boundary", async () => {
    vi.doMock("astro:env/server", () => ({
      AUTH_PEPPER: "a".repeat(32),
    }));
    vi.resetModules();

    const mod = await import("@/lib/child-auth");
    expect(mod.isAuthPepperConfigured()).toBe(true);
  });
});

describe("syntheticEmail", () => {
  let childAuth: ChildAuthModule;

  beforeAll(async () => {
    childAuth = await loadChildAuth();
  });

  it("formats username as a synthetic local email", () => {
    expect(childAuth.syntheticEmail("KidName")).toBe("kidname@numcio.local");
  });

  it("trims and lowercases the username", () => {
    expect(childAuth.syntheticEmail("  TestUser  ")).toBe("testuser@numcio.local");
  });
});

describe("hashPicturePassword and verifyPicturePassword", () => {
  let childAuth: ChildAuthModule;
  const triple = "apple|dog|pizza";

  beforeAll(async () => {
    childAuth = await loadChildAuth();
  });

  it("round-trips hash and verify without mocking bcrypt", async () => {
    const hash = await childAuth.hashPicturePassword(triple);
    expect(await childAuth.verifyPicturePassword(triple, hash)).toBe(true);
  });

  it("rejects a mismatched triple", async () => {
    const hash = await childAuth.hashPicturePassword(triple);
    expect(await childAuth.verifyPicturePassword("banana|cat|bread", hash)).toBe(false);
  });
});

describe("deriveInternalPassword", () => {
  let childAuth: ChildAuthModule;

  beforeAll(async () => {
    childAuth = await loadChildAuth();
  });

  it("derives a stable internal password for a username", () => {
    const first = childAuth.deriveInternalPassword("testuser");
    const second = childAuth.deriveInternalPassword("  TestUser  ");
    expect(first).toBe(second);
    expect(first.length).toBeGreaterThan(0);
  });

  it("throws when AUTH_PEPPER is unset or shorter than 32 characters", async () => {
    vi.doMock("astro:env/server", () => ({
      AUTH_PEPPER: "",
    }));
    vi.resetModules();

    const mod = await import("@/lib/child-auth");
    expect(() => mod.deriveInternalPassword("testuser")).toThrow("AUTH_PEPPER is unset or shorter than 32 characters.");
  });
});

afterEach(() => {
  vi.unmock("astro:env/server");
  vi.resetModules();
  restoreTestEnv();
});
