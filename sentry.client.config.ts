import * as Sentry from "@sentry/astro";

function readPublicEnv(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  return trimmed === "" ? undefined : trimmed;
}

const dsn = readPublicEnv(import.meta.env.PUBLIC_SENTRY_DSN);
const environment = readPublicEnv(import.meta.env.PUBLIC_SENTRY_ENVIRONMENT) ?? "development";

Sentry.init({
  dsn,
  environment,
  enabled: environment === "production" && Boolean(dsn),
  dataCollection: {
    userInfo: false,
    httpBodies: [],
  },
  tracesSampleRate: 0,
});
