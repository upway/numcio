---
change_id: testing-ci-quality-gates
title: CI quality gates for PR tests and env parity
status: impl_reviewed
created: 2026-07-29
updated: 2026-07-29
archived_at: null
---

## Notes

Open a change folder for rollout Phase 4 of context/foundation/test-plan.md: "CI quality gates".

Goal: Run tests on every PR; document env parity for test-to-prod promotion.

Risk covered: #6 — Change promoted test-to-prod breaks auth or DB access — env or schema mismatch surfaces only after deploy.

Test types planned: CI workflow, config smoke.

Risk response intent (§2):
- Build and test pass in CI
- Required env vars documented
- Migration/schema assumptions explicit
- Cheapest layer: CI job running vitest + build; config smoke script
- Anti-pattern to avoid: e2e against real prod

Quality gates this phase must enforce (§5):
- unit + integration → required in CI after Phase 4
- pre-prod smoke → planned after Phase 4 (document / light gate; not e2e against prod)

Current baseline (do not ignore):
- `.github/workflows/ci.yml` today: checkout → npm ci → astro sync → lint → build (SUPABASE_URL / SUPABASE_KEY secrets only)
- Local scripts already exist: `npm run test:unit`, `test:integration`, `test:run`, `test:e2e` (+ Playwright helpers from Phase 3)
- Phase 3 e2e already shipped; Phase 4 decides what belongs in CI vs stays local (cost × signal — e2e in CI needs Supabase/Docker or a deliberate deferral)

Constraints from test-plan:
- Cost × signal: do not promote e2e into CI just because it "feels safer"
- Do not run e2e against real prod
- After creating the folder, continue: /10x-research → /10x-plan → /10x-implement
- When done: mark Phase 4 complete in test-plan §3 and fill any relevant §6 cookbook notes for CI

Sources to read first:
- context/foundation/test-plan.md (§2 risk #6, §3 Phase 4, §5 Quality Gates, §6.1–§6.3)
- .github/workflows/ci.yml
- package.json test scripts
- context/changes/testing-bootstrap-auth-critical-path/ (how unit/integration were set up)
- context/changes/testing-mobile-smoke-single-viewport/deferrals.md (what Phase 3 deferred)
