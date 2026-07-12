import type { AstroCookies } from "astro";

import { createClient } from "@/lib/supabase";

/** SSR Supabase client seeded from a raw `Cookie` header — mirrors production `createClient`. */
export function createSsrClientFromCookies(cookieHeader: string) {
  const headers = new Headers({ Cookie: cookieHeader });
  const written = new Map<string, string>();

  const cookies = {
    get(name: string) {
      return written.get(name);
    },
    has(name: string) {
      return written.has(name);
    },
    set(name: string, value: string, _options?: unknown) {
      written.set(name, value);
    },
    delete(name: string) {
      written.delete(name);
    },
    headers() {
      return new Headers();
    },
    merge() {
      return cookies;
    },
  } as AstroCookies;

  const client = createClient(headers, cookies);
  if (!client) {
    throw new Error("Supabase client unavailable — check env vars.");
  }

  return client;
}
