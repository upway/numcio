// @ts-check
import { defineConfig, envField } from "astro/config";

import react from "@astrojs/react";
import sitemap from "@astrojs/sitemap";
import tailwindcss from "@tailwindcss/vite";
import cloudflare from "@astrojs/cloudflare";
import sentry from "@sentry/astro";

// https://astro.build/config
export default defineConfig({
  output: "server",
  integrations: [
    react(),
    sitemap(),
    // No authToken / org / project — source-map upload deferred until auto-deploy.
    sentry({
      sourcemaps: { disable: true },
      telemetry: false,
      // Cloudflare Worker entry is wrapped in sentry.server.config.ts via withSentry.
      autoInstrumentation: { requestHandler: false },
    }),
  ],
  vite: {
    plugins: [tailwindcss()],
    optimizeDeps: {
      include: [
        "astro/env/runtime",
        "react",
        "react-dom",
        "react/jsx-dev-runtime",
        "zod",
        "@supabase/supabase-js",
        "@supabase/ssr",
      ],
    },
    ssr: {
      optimizeDeps: {
        include: [
          "astro/env/runtime",
          "react",
          "react/jsx-dev-runtime",
          "react-dom/server",
          "zod",
          "@supabase/supabase-js",
          "@supabase/ssr",
        ],
        // bcryptjs triggers a mid-request dep re-bundle + worker reload in dev; load it directly instead.
        exclude: ["bcryptjs"],
      },
      noExternal: ["bcryptjs"],
    },
  },
  adapter: cloudflare(),
  env: {
    schema: {
      SUPABASE_URL: envField.string({ context: "server", access: "secret", optional: true }),
      SUPABASE_KEY: envField.string({ context: "server", access: "secret", optional: true }),
      SUPABASE_SERVICE_ROLE_KEY: envField.string({ context: "server", access: "secret", optional: true }),
      AUTH_PEPPER: envField.string({ context: "server", access: "secret", optional: true }),
      SENTRY_DSN: envField.string({ context: "server", access: "secret", optional: true }),
      SENTRY_ENVIRONMENT: envField.string({ context: "server", access: "secret", optional: true }),
      SENTRY_RELEASE: envField.string({ context: "server", access: "secret", optional: true }),
      // Browser bundle (public by design; same DSN value as server SENTRY_DSN).
      PUBLIC_SENTRY_DSN: envField.string({ context: "client", access: "public", optional: true }),
      PUBLIC_SENTRY_ENVIRONMENT: envField.string({ context: "client", access: "public", optional: true }),
    },
  },
});
