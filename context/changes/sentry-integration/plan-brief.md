# Sentry Integration — Plan Brief

> Full plan: `context/changes/sentry-integration/plan.md`
> Research: _(none — planned from roadmap S-06 + codebase scan)_

## What & Why

Ops need unhandled **client and Cloudflare Worker** errors in Sentry, tagged with **release** and **environment**, so production failures are actionable without relying only on `wrangler tail` (roadmap S-06).

## Starting Point

No `@sentry/*` today — only Workers `observability.enabled`. Stack already matches Sentry’s Astro 6 + `@astrojs/cloudflare` v13 Workers guide (`nodejs_compat` on). Secrets/docs are gated by `config-smoke` for Supabase/auth only.

## Desired End State

Production-only error Issues from browser islands and the Worker, with release tags and scrubbed PII/bodies; thin ErrorBoundary fallback on main islands; DSN/environment documented across the three-surface secrets matrix. Source maps deferred.

## Key Decisions Made

| Decision | Choice | Why (1 sentence) | Source |
| -------- | ------ | ---------------- | ------ |
| Product surface | Errors only | Matches S-06; minimizes Workers CPU/quota | Plan |
| Source maps | Defer; release tags now | Auto-deploy not ready; `CF_VERSION_METADATA` covers release | Plan |
| Privacy | Strip userInfo + httpBodies | Kids’ product; stacks/URL/release still useful | Plan |
| Environments | Production only | Avoid local/preview noise | Plan |
| Capture extras | Unhandled + signup cleanup | One existing ops hotspot beyond auto capture | Plan |
| Client UX | Thin ErrorBoundary + fallback | Report crashes and avoid blank islands for kids | Plan |
| Verification | Manual + config-smoke | No flaky CI→Sentry coupling | Plan |
| Secrets/docs | Full matrix for DSN + environment | Same discipline as Supabase secrets | Plan |

## Scope

**In scope:**

- `@sentry/astro` + `@sentry/cloudflare`, custom Worker entry, client config
- Production gate, scrubbing, release via version metadata
- ErrorBoundary on practice/auth islands
- Signup `captureException`; env example, deploy-plan, CLAUDE, config-smoke

**Out of scope:**

- Tracing, logs, replay, source maps / auth token
- Preview/local sending, `setUser`, custom 404/500 pages, CI canary events

## Architecture / Approach

```
Browser (sentry.client.config.ts + ErrorBoundary)
    ↓ errors
Sentry Issues ← Worker (sentry.server.config.ts → withSentry(adapter handler))
                    ↑ DSN + SENTRY_ENVIRONMENT=production (Wrangler)
                    ↑ release from CF_VERSION_METADATA
```

## Phases at a Glance

| Phase | What it delivers | Key risk |
| ----- | ---------------- | -------- |
| 1. Server Worker instrumentation | Wrapped entry, env schema, scrubbing, release binding | Wrong `main` entry breaks deploy/dev |
| 2. Browser SDK + ErrorBoundary | Client capture + island fallback UI | Client DSN/env mismatch with server gate |
| 3. App capture + ops handoff | Signup capture, docs/smoke, verify checklist | Soft-disable forgotten (DSN unset in prod) |

**Prerequisites:** Sentry org/project + DSN; Wrangler auth for prod secret/var; no product-slice blockers.
**Estimated effort:** ~1–2 sessions across 3 phases (manual Sentry UI checks after deploy).

## Open Risks & Assumptions

- Temporary test routes for verification must be removed before considering done.
- Preview deploys later must not inherit `SENTRY_ENVIRONMENT=production` by accident.
- Source-map follow-up needed once Workers Builds / deploy CI exists.

## Success Criteria (Summary)

- Production errors from client + Worker show in Sentry with environment + release
- No child PII / bodies on events; local/dev stays silent
- Config-smoke and deploy-plan document DSN + environment without requiring auth token
