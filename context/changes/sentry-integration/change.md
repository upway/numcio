---
change_id: sentry-integration
title: Sentry integration
status: implementing
created: 2026-07-29
updated: 2026-07-29
archived_at: null
---

## Notes

Roadmap S-06. Decisions from `/10x-plan`: errors-only; release tags now / source maps deferred; scrub userInfo+bodies; production only; unhandled + signup cleanup capture; thin ErrorBoundary; manual verify + config-smoke; full secrets matrix for DSN + environment (no auth token yet).

### Manual verify checklist (Phase 3)

Canonical copy also lives in `context/deployment/deploy-plan.md` Phase 8. CI must not post canary events.

1. Set prod `SENTRY_DSN` + `SENTRY_ENVIRONMENT=production` (+ build-time `PUBLIC_*`); redeploy.
2. Trigger one server + one client error → Issues with `environment=production` and a release id.
3. Confirm scrubbing: no child username / request body.
4. Local `npm run dev` (non-production env) → no new Issues.
5. Remove any temporary test routes/buttons.
