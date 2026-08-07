# Sentry Integration Implementation Plan

## Overview

Wire production-only Sentry error reporting for browser React islands and the Cloudflare Worker (Astro SSR), tagged with release and environment, so ops can act on production failures without relying only on `wrangler tail`. Privacy-safe defaults for a kids’ product; no tracing, logs, replay, or source-map upload in this slice.

## Current State Analysis

- Roadmap **S-06** asks for unhandled client + Worker errors in Sentry with release/environment context.
- No `@sentry/*` packages. Observability is Cloudflare Workers `observability.enabled` only (`wrangler.jsonc`).
- Stack matches Sentry’s Astro-on-Cloudflare guide prerequisites: Astro 6, `@astrojs/cloudflare` v13+, Workers entry `@astrojs/cloudflare/entrypoints/server`, `nodejs_compat` already on.
- Single shared layout (`src/layouts/Layout.astro`); middleware only attaches `locals.user`; no React ErrorBoundary; no custom 404/500 pages.
- Secrets today: four Supabase/auth keys across `.dev.vars`, Wrangler vault, and CI — documented and gated by `scripts/config-smoke.mjs`. No Sentry DSN / environment vars.
- Auto-deploy (Workers Builds) is not started; source-map auth-token wiring is deferred until that exists.

### Key Discoveries:

- Official path: `@sentry/astro` + `@sentry/cloudflare`, custom `sentry.server.config.ts` wrapping the adapter handler with `Sentry.withSentry`, `wrangler.jsonc` `main` pointed at that file (`docs.sentry.io` Astro on Cloudflare).
- Release without inventing CI: Wrangler `version_metadata` binding (`CF_VERSION_METADATA`) — SDK auto-detects release from it when unset.
- Client init lives in root `sentry.client.config.ts` (picked up by `@sentry/astro`); no need to hand-edit `Layout.astro` for SDK bootstrap.
- Only intentional server “ops should know” site today: orphan auth cleanup in `src/pages/api/auth/signup.ts` (~L98–103) via `console.error`.

## Desired End State

1. Unhandled exceptions on the Worker and in browser islands appear as Sentry Issues when `environment === "production"` and a DSN is configured; otherwise the SDK is a no-op.
2. Events carry `environment` and `release` (from `CF_VERSION_METADATA` and/or `SENTRY_RELEASE`); no user PII or HTTP bodies.
3. Main interactive islands (`PracticeApp`, auth forms) wrapped in a thin ErrorBoundary that reports to Sentry and shows a simple reload fallback.
4. Signup orphan-cleanup failures use `captureException` (still no user/body payloads).
5. `.env.example`, Astro `env.schema`, deploy-plan secrets matrix, CLAUDE/env notes, and `config-smoke` document `SENTRY_DSN` + `SENTRY_ENVIRONMENT` (+ release guidance); auth token for source maps is explicitly out of scope / deferred.
6. Manual verify checklist exists; no live Sentry calls from CI.

## What We're NOT Doing

- Performance tracing, Sentry logs, Session Replay, or User Feedback widgets.
- Source-map upload / `SENTRY_AUTH_TOKEN` / org+project build plugin options (defer until auto-deploy).
- Enabling Sentry for local or preview environments (production only).
- Attaching child usernames, emails, or Supabase user ids via `setUser`.
- Custom 404/500 Astro pages (orthogonal UX; not required for capture).
- Replacing Cloudflare Workers observability / `wrangler tail`.
- Broad `captureException` across all handled API/UX failures (auth redirect errors, practice saveFailed, etc.).
- CI canary events to the real Sentry project.
- Auto-deploy / Workers Builds wiring.

## Implementation Approach

Follow Sentry’s Astro 6 + Cloudflare Workers guide: dual packages, custom Worker entry for server, `@sentry/astro` + `sentry.client.config.ts` for browser. Gate sending with production environment + optional DSN. Scrub via `dataCollection`. Tag release via `CF_VERSION_METADATA`. Add a small shared ErrorBoundary for islands. Extend the existing three-surface secrets + config-smoke pattern for DSN/environment. Verify manually after a production (or temporary prod-flagged) deploy.

## Critical Implementation Details

**Worker entry swap:** Changing `wrangler.jsonc` `main` from `@astrojs/cloudflare/entrypoints/server` to `./sentry.server.config.ts` is load-bearing — that file must re-export `Sentry.withSentry(..., handler)` wrapping the same adapter entry. Local `npm run dev` / `build` / `deploy` must still work with `nodejs_compat` unchanged.

**Production gate:** Prefer an explicit `SENTRY_ENVIRONMENT` (or Wrangler `vars.SENTRY_ENVIRONMENT`) set to `production` only on the prod Worker. Client and server init both use `enabled: environment === "production"` (and no-op when DSN missing). Do not infer “production” solely from `import.meta.env.PROD` for the Worker — build artifacts are production-mode even for previews if those are added later.

**DSN surfaces:** Browser DSN is public by design — document as `SENTRY_DSN` (same value server-side). Put runtime DSN in Wrangler secrets or vars; local `.dev.vars` may hold a placeholder but events must stay disabled unless environment is production. Do not add `SENTRY_AUTH_TOKEN` to the matrix in this slice.

**Errors-only:** Set `tracesSampleRate: 0` (or omit tracing integrations). Do not enable `enableLogs`, replay, or feedback integrations in client or server config.

---

## Phase 1: Server Worker Instrumentation

### Overview

Install SDKs, wrap the Cloudflare Worker entry with Sentry, declare env fields, and configure errors-only + privacy + production gate + release metadata on the server.

### Changes Required:

#### 1. Dependencies

**File**: `package.json`

**Intent**: Add the official Astro + Cloudflare Sentry SDKs at versions meeting the guide minimum (v10.40.0+).

**Contract**: Runtime deps `@sentry/astro` and `@sentry/cloudflare` (compatible pair). No Sentry CLI / auth-token tooling yet.

#### 2. Custom Worker entry

**File**: `sentry.server.config.ts` (new, repo root)

**Intent**: Instrument the Worker so unhandled server/API errors are captured with shared options.

**Contract**: Import adapter handler from `@astrojs/cloudflare/entrypoints/server`; export `default Sentry.withSentry((env) => ({...}), handler)`. Options must include: `dsn` from `env.SENTRY_DSN`, `environment` from `env.SENTRY_ENVIRONMENT` (fallback safe non-prod), `enabled` only when environment is `production` and DSN present, `dataCollection: { userInfo: false, httpBodies: [] }`, `tracesSampleRate: 0` (or equivalent no-tracing). Prefer leaving `release` unset so SDK picks `CF_VERSION_METADATA` / `SENTRY_RELEASE` per docs.

#### 3. Wrangler entry + version metadata

**File**: `wrangler.jsonc`

**Intent**: Point the Worker at the Sentry-wrapped entry and expose Cloudflare version metadata for release tagging.

**Contract**: `"main": "./sentry.server.config.ts"`; add `version_metadata.binding` = `CF_VERSION_METADATA`. Keep existing `nodejs_compat`, assets, and `observability.enabled`. Do not commit DSN values into this file.

#### 4. Env schema

**File**: `astro.config.mjs`

**Intent**: Declare Sentry runtime config the same way as other server secrets, and register the Astro Sentry integration (without source-map auth).

**Contract**: Add optional server env fields `SENTRY_DSN`, `SENTRY_ENVIRONMENT` (and optionally `SENTRY_RELEASE` if useful for non-Workers builds). Add `sentry()` to `integrations` **without** `authToken` / org / project upload options. Client DSN for `sentry.client.config.ts` may use `import.meta.env` / public schema field if required by Astro — prefer one documented DSN name aligned with `.env.example`.

### Success Criteria:

#### Automated Verification:

- `npm install` succeeds with `@sentry/astro` and `@sentry/cloudflare` present
- `npm run build` succeeds with wrangler `main` pointing at `sentry.server.config.ts`
- `npm run lint` passes on touched files
- Missing DSN / non-production environment does not break local `npm run dev` or build

#### Manual Verification:

- After setting prod DSN + `SENTRY_ENVIRONMENT=production` on a deployed Worker, an intentional unhandled throw from a temporary API route (or docs-style test route removed before merge if preferred) appears in Sentry with environment + release
- Confirm event has no user PII / request body payloads

**Implementation Note**: After completing this phase and all automated verification passes, pause here for manual confirmation from the human that the manual testing was successful before proceeding to the next phase. Phase blocks use plain bullets — the corresponding `- [ ]` checkboxes for these items live in the `## Progress` section at the bottom of the plan.

---

## Phase 2: Browser SDK + ErrorBoundary

### Overview

Initialize client-side Sentry with the same privacy and production gates, and wrap main React islands so render crashes report and show a simple fallback.

### Changes Required:

#### 1. Client config

**File**: `sentry.client.config.ts` (new, repo root)

**Intent**: Capture unhandled browser errors/rejections from islands and scripts under the same policy as the server.

**Contract**: `Sentry.init` from `@sentry/astro` with DSN from the documented public/client env, `environment` aligned with server, `enabled` only for production + DSN, `dataCollection` scrubbing, `tracesSampleRate: 0`, no replay/feedback/tracing integrations.

#### 2. ErrorBoundary component

**File**: `src/components/SentryErrorBoundary.tsx` (new) — or under `src/components/ui/` only if it fits existing patterns; prefer a small app-level component

**Intent**: Convert React render failures into Sentry events and a kid-safe recovery UI instead of a blank island.

**Contract**: Class or library boundary that calls `Sentry.captureException` on error; renders a short message + reload affordance (Polish or English consistent with nearby UI). No `setUser`. Export a wrapper usable around island roots.

#### 3. Wrap interactive islands

**Files**: `src/pages/practice.astro`, `src/pages/auth/signin.astro`, `src/pages/auth/signup.astro` (and `animations/preview.astro` if low-cost / same pattern)

**Intent**: Ensure the highest-traffic interactive surfaces report client crashes.

**Contract**: Island roots wrapped by the ErrorBoundary (either as parent island or composition inside the React tree). Auth and practice must be covered; preview page optional but preferred for consistency.

### Success Criteria:

#### Automated Verification:

- `npm run build` and `npm run lint` pass
- ErrorBoundary module typechecks and is imported from the listed pages

#### Manual Verification:

- In a production-enabled deploy, trigger a deliberate client throw behind a temporary control (or ErrorBoundary test path) → Issue in Sentry + fallback UI visible
- Local/dev with non-production environment does not send client events

**Implementation Note**: Pause for human confirmation of manual checks before Phase 3.

---

## Phase 3: App Capture + Ops Handoff

### Overview

Capture the known signup cleanup failure explicitly, extend secrets/docs/config-smoke for DSN + environment + release guidance, and leave a manual verify checklist — without source-map tokens or CI→Sentry network calls.

### Changes Required:

#### 1. Signup orphan cleanup

**File**: `src/pages/api/auth/signup.ts`

**Intent**: Make the existing ops-critical cleanup failure visible in Sentry when production capture is on.

**Contract**: On `cleanupError`, call `Sentry.captureException` (from `@sentry/cloudflare` or `@sentry/astro` server API as appropriate in this runtime) with non-PII context (e.g. error message / code only — **do not** attach username or email). Keep user-facing redirect behavior unchanged. `console.error` may remain or be replaced; prefer capture as the primary signal.

#### 2. Env example + config smoke

**Files**: `.env.example`, `scripts/config-smoke.mjs`

**Intent**: Keep the three-surface matrix honest and CI-gated like Supabase secrets.

**Contract**: Document `SENTRY_DSN=` and `SENTRY_ENVIRONMENT=` (comment that production sends only when environment is `production`; auth token deferred). Extend `REQUIRED_ENV` (or a parallel optional/required list — prefer **required documentation** of the keys in example + schema + deploy-plan, same pattern as today) so smoke fails if keys disappear from `.env.example`, `astro.config.mjs`, or deploy-plan. Do **not** require DSN to be set at build time (optional at runtime).

#### 3. Deploy plan + agent rules

**Files**: `context/deployment/deploy-plan.md`, `CLAUDE.md` (Environment / ops notes as appropriate)

**Intent**: Operators know where to put DSN/environment, that release comes from version metadata, and that source maps wait for auto-deploy.

**Contract**: Add Sentry rows to secrets matrix / Phase 8 ops: Wrangler secret or var for `SENTRY_DSN`, var `SENTRY_ENVIRONMENT=production` on prod only, note `CF_VERSION_METADATA` for release, explicit “source maps / `SENTRY_AUTH_TOKEN` deferred.” CLAUDE Environment bullet lists the new vars and production-only behavior.

#### 4. Verify checklist (in change notes or deploy-plan Phase 8)

**File**: `context/deployment/deploy-plan.md` and/or `context/changes/sentry-integration/change.md` Notes

**Intent**: Human can prove capture without CI spam.

**Contract**: Short checklist: set prod secrets → deploy → trigger one server + one client error → confirm Issues with `environment=production` and a release id → remove any temporary test routes. State that CI must not post canary events.

### Success Criteria:

#### Automated Verification:

- `npm run test:config-smoke` passes with Sentry keys documented
- `npm run lint` and `npm run build` pass
- Unit/integration suites still pass (`npm run test:unit`, `npm run test:integration` as applicable in CI)

#### Manual Verification:

- Production Worker has `SENTRY_DSN` + `SENTRY_ENVIRONMENT=production` set; one real or intentional error shows in Sentry UI with release tag
- Confirm scrubbing: no child username / request body on the event
- Confirm local `npm run dev` does not create Issues when environment is unset or non-production

**Implementation Note**: After Phase 3 automated + manual verification, mark S-06 ready for archive when the human signs off.

---

## Testing Strategy

### Unit Tests:

- No mandatory unit tests for SDK init (transport mocking optional). Prefer config-smoke as the regression net for env/doc alignment.

### Integration Tests:

- Do not call Sentry’s ingest API from CI.
- Existing API integration tests must remain green; signup path behavior (redirects) unchanged when capture is no-op.

### Manual Testing Steps:

1. Deploy (or temporarily set production env on a controlled Worker) with DSN set.
2. Trigger one unhandled server error and one client island error; confirm two Issues (or related events) with `environment=production` and a non-empty release.
3. Inspect event payloads for absence of user info and bodies.
4. Run app locally without production environment; confirm no new Issues.
5. Remove any temporary test-only routes/buttons before considering the change done.

## Performance Considerations

- Errors-only (`tracesSampleRate: 0`) keeps Worker CPU and payload cost low — important given prior free-tier/CPU concerns in `infrastructure.md`.
- SDK still adds bundle weight; verify `npm run build` / deploy size remains acceptable. Do not add replay.

## Migration Notes

- Existing production Worker needs new secret/var after merge: `SENTRY_DSN`, `SENTRY_ENVIRONMENT=production`, then redeploy so `main` entry + version metadata apply.
- No database migration.
- Rollback: revert wrangler `main` to `@astrojs/cloudflare/entrypoints/server` and remove Sentry packages, or unset DSN / set environment away from `production` for an immediate soft disable.

## References

- Roadmap: `context/foundation/roadmap.md` (S-06)
- Sentry docs: [Astro on Cloudflare](https://docs.sentry.io/platforms/javascript/guides/cloudflare/frameworks/astro/)
- Deploy secrets matrix: `context/deployment/deploy-plan.md`
- Config smoke: `scripts/config-smoke.mjs`
- Signup cleanup hotspot: `src/pages/api/auth/signup.ts`

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Server Worker Instrumentation

#### Automated

- [x] 1.1 `npm install` succeeds with `@sentry/astro` and `@sentry/cloudflare` present — 7170032
- [x] 1.2 `npm run build` succeeds with wrangler `main` pointing at `sentry.server.config.ts` — 7170032
- [x] 1.3 `npm run lint` passes on touched files — 7170032
- [x] 1.4 Missing DSN / non-production environment does not break local `npm run dev` or build — 7170032

#### Manual

- [x] 1.5 After setting prod DSN + `SENTRY_ENVIRONMENT=production` on a deployed Worker, an intentional unhandled throw appears in Sentry with environment + release — 7170032
- [x] 1.6 Confirm event has no user PII / request body payloads — 7170032

### Phase 2: Browser SDK + ErrorBoundary

#### Automated

- [x] 2.1 `npm run build` and `npm run lint` pass — f564b82
- [x] 2.2 ErrorBoundary module typechecks and is imported from the listed pages — f564b82

#### Manual

- [x] 2.3 Production-enabled deploy: deliberate client throw → Issue in Sentry + fallback UI visible — f564b82
- [x] 2.4 Local/dev with non-production environment does not send client events — f564b82

### Phase 3: App Capture + Ops Handoff

#### Automated

- [x] 3.1 `npm run test:config-smoke` passes with Sentry keys documented
- [x] 3.2 `npm run lint` and `npm run build` pass
- [x] 3.3 Unit/integration suites still pass

#### Manual

- [ ] 3.4 Production Worker secrets set; intentional error shows in Sentry with release tag
- [ ] 3.5 Confirm scrubbing: no child username / request body on the event
- [ ] 3.6 Local `npm run dev` does not create Issues when environment is unset or non-production
