import * as Sentry from "@sentry/cloudflare";
import handler from "@astrojs/cloudflare/entrypoints/server";

interface SentryEnv {
  SENTRY_DSN?: string;
  SENTRY_ENVIRONMENT?: string;
  SENTRY_RELEASE?: string;
}

export default Sentry.withSentry((env: SentryEnv) => {
  const trimmedDsn = env.SENTRY_DSN?.trim();
  const dsn = trimmedDsn === "" ? undefined : trimmedDsn;
  const trimmedEnvironment = env.SENTRY_ENVIRONMENT?.trim();
  const environment = trimmedEnvironment === "" || trimmedEnvironment == null ? "development" : trimmedEnvironment;

  return {
    dsn,
    environment,
    enabled: environment === "production" && Boolean(dsn),
    dataCollection: {
      userInfo: false,
      httpBodies: [],
    },
    tracesSampleRate: 0,
  };
}, handler);
