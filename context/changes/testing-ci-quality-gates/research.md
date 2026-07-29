---
date: 2026-07-29T17:27:12+02:00
researcher: Cursor Agent
git_commit: d05ba56dfe36482897738e63550659b4d23878d3
branch: main
repository: numcio
topic: "Phase 4 — CI quality gates for risk #6 (env/schema mismatch on test-to-prod)"
tags: [research, codebase, ci, vitest, config-smoke, env-parity, migrations, github-actions]
status: complete
last_updated: 2026-07-29
last_updated_by: Cursor Agent
---

# Research: Phase 4 — CI quality gates (risk #6)

**Date**: 2026-07-29T17:27:12+02:00
**Researcher**: Cursor Agent
**Git Commit**: d05ba56dfe36482897738e63550659b4d23878d3
**Branch**: main
**Repository**: numcio

## Research Question

What must change so every PR runs meaningful tests and env/schema assumptions for test-to-prod are explicit — covering test-plan risk #6 — without promoting e2e against real prod or paying unjustified Playwright CI cost?

## Summary

CI today is **lint + build only** (two GitHub secrets). Vitest unit/integration and Playwright e2e already exist locally. Risk #6 is largely unguarded: runtime needs **four** secrets (`SUPABASE_URL`, `SUPABASE_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `AUTH_PEPPER`) but deploy/CI docs still mostly document two; hosted migration apply-before-Worker-deploy is not sequenced; no config-smoke script exists.

**Recommended Phase 4 shape:**

1. **Config smoke** (no network / no prod) — assert env doc surfaces, Astro schema keys, migration allowlist, and deploy-plan migration-before-promote note.
2. **Unit tests in CI** — `npm run test:unit` works with committed `.env.test`; no Docker.
3. **Integration in CI** — real signal needs Docker + `supabase start` (skip-only without Supabase is a **fake green** gate). Required by test-plan §5 after Phase 4.
4. **Defer required e2e CI** — cost × signal; keep local; reconcile §5 e2e row; document in deferrals.
5. **Docs** — four-secret matrix in deploy-plan; fix README “no migrations” stale line; cookbook §6 CI notes; mark Phase 4 complete.

## Detailed Findings

### CI baseline

[`.github/workflows/ci.yml`](.github/workflows/ci.yml) runs: checkout → Node 22 → `npm ci` → `astro sync` → lint → build with `SUPABASE_URL` / `SUPABASE_KEY` only. No vitest, e2e, config smoke, or Supabase service.

### Env surfaces (build vs runtime vs tests)

| Var | Build (CI) | Runtime (Worker) | Vitest / e2e |
|-----|------------|------------------|--------------|
| `SUPABASE_URL` | yes | required for auth | local URL for integration |
| `SUPABASE_KEY` | yes | required (anon) | yes |
| `SUPABASE_SERVICE_ROLE_KEY` | **no** | required (child login lookup) | yes (`.env.test`) |
| `AUTH_PEPPER` (≥32) | **no** | required (signup/signin) | yes |

All four are `optional: true` in `astro.config.mjs` env schema — build can pass with missing runtime secrets; `src/lib/config-status.ts` only banners at runtime.

Committed [`.env.test`](.env.test) holds local demo JWTs + pepper. [`.env.example`](.env.example) documents all four. Deploy-plan secrets matrix still lists only URL+KEY (`context/deployment/deploy-plan.md`).

### Vitest CI readiness

- **Unit** (`src/lib/**/*.test.ts`, ~7 files): CI-ready via `npm run test:unit` + committed `.env.test`. No live Supabase.
- **Integration** (`src/pages/api/**/*.test.ts` + `tests/integration-smoke.test.ts`): gated with `describe.skipIf(!supabaseUp)`. Without Docker Supabase → **all skipped, exit 0**. Helpers **refuse remote URLs** (`tests/helpers/require-supabase.ts`) — hosted CI secrets cannot substitute for local stack.
- Bootstrap plan explicitly deferred CI to Phase 4; integration was designed local-first.

### E2e CI (Phase 3 deferral)

Phase 3 deferrals already pointed CI e2e at Phase 4. Full Playwright on every PR needs Docker Supabase, Chromium install, seed (~30–60s), Astro cold compile, serial workers, ~10 min budget. Seed skip currently yields green with zero browser assertions unless fail-closed.

Test-plan §5 says “e2e … required after Phase 3” on CI, but Phase 3 deferred membership to Phase 4 — **doc contradiction**. Risk #6 cheapest layer is vitest + build + config smoke; anti-pattern is e2e against real prod. **Defer required e2e CI**; reconcile §5.

### Migrations / schema parity

Two forward migrations:

- `20260627120000_child_domain_schema.sql` — child domain + RLS
- `20260708120000_guest_practice_anon_select.sql` — anon catalog SELECT

Deploy-plan warns Worker rollback ≠ DB rollback but **does not** sequence hosted `db push` before Worker promote. README still claims no migrations needed (stale). Schema drift local→hosted is **not** caught in CI.

### Config smoke (missing)

No dedicated script. Closest: runtime `config-status.ts` (UI banner), manual deploy-plan checklists. Test-plan risk #6 explicitly wants a config smoke script.

## Code References

- `.github/workflows/ci.yml:1-24` — current CI
- `astro.config.mjs:45-50` — four optional secrets
- `src/lib/config-status.ts:11-31` — runtime missing-config checks
- `package.json:15-28` — test scripts
- `vitest.setup.ts` / `tests/helpers/test-env.ts` — `.env.test` bootstrap
- `tests/helpers/require-supabase.ts:16-68` — local-only integration gate
- `tests/setup/integration.ts:20-60` — `db reset` + seed
- `playwright.config.ts:18-62` — serial e2e, CI timeouts, webServer
- `context/deployment/deploy-plan.md:52-60` — two-secret matrix (stale vs app)
- `context/foundation/test-plan.md:48,64,82,123-128` — risk #6, Phase 4, gates
- `context/changes/testing-mobile-smoke-single-viewport/deferrals.md:5-11` — CI e2e deferred

## Architecture Insights

- **CI ≠ deploy:** GHA validates; Workers Builds / `wrangler deploy` promote. Env must stay consistent across `.dev.vars`, GitHub secrets (build), and Wrangler vault (runtime) — currently only two of four names are in the matrix.
- **Fake-green trap:** Running `test:integration` or `test:e2e` in CI without Supabase + fail-closed setup looks like coverage while asserting nothing.
- **Local JWT in `.env.test`:** Safe for CI unit/integration against Docker local stack; do not confuse with hosted secrets used for `astro build`.

## Historical Context (from prior changes)

- `testing-bootstrap-auth-critical-path/plan.md` — integration local-only; CI = Phase 4
- `testing-mobile-smoke-single-viewport/deferrals.md` — e2e CI deferred to Phase 4 with Docker sketch
- `child-domain-schema/plan.md` — assumed deploy-plan would cover hosted migration push (never landed as runbook step)
- Archive S-01 — added `SERVICE_ROLE` + `AUTH_PEPPER`; CI still only needs URL+KEY for build

## Related Research

- `context/changes/testing-bootstrap-auth-critical-path/research.md`
- `context/changes/testing-mobile-smoke-single-viewport/research.md`
- `context/changes/testing-practice-session-domain/research.md`

## Open Questions (resolved for planning)

| Question | Recommendation |
|----------|----------------|
| Integration in CI without Docker? | **No** — skip-only is fake green. Use Supabase CLI + Docker on `ubuntu-latest`, or defer integration CI with explicit deferral (conflicts with §5 “required”). Prefer Docker job. |
| Promote e2e to required CI? | **Defer** — document cost × signal; fix §5 wording; keep local. |
| Config smoke hit prod? | **No** — file/doc assertions only. |
| Expand Wrangler checklist to four secrets? | **Yes** — update deploy-plan matrix + README; smoke asserts doc presence. |
