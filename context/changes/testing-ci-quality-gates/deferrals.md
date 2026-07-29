# Deferrals — testing-ci-quality-gates

Known gaps and follow-ups outside this change's CI quality-gate scope (risk #6).

## Required Playwright e2e in CI

**Observed / decided:** Phase 3 shipped local e2e (`npm run test:e2e`). Phase 4 evaluated promoting it to a required PR gate and **deferred**.

**Why (cost × signal):** Full e2e on every PR needs Docker Supabase, Chromium install, seed (~30–60s), Astro cold compile, and serial Playwright workers (~10 min budget). Risk #6's cheapest layer is vitest + build + config smoke — not browser smoke. Silent skip when seed fails would also produce a fake-green gate unless fail-closed.

**What CI does enforce instead:** lint, `test:config-smoke`, `test:unit`, `test:integration` (local Supabase via `npx supabase start`), build.

**Anti-pattern:** Do not run e2e against real production / hosted Supabase from CI.

**Future sketch (optional):** Non-blocking nightly or `workflow_dispatch` job with fail-closed seed; or a single `practice-start` project only. Revisit if browser regressions ship past local e2e.

**References:** `context/foundation/test-plan.md` §1 cost × signal, §5 e2e row; `context/changes/testing-mobile-smoke-single-viewport/deferrals.md`.

## Hosted vault completeness

**Observed:** Deploy-plan still tracks incomplete Wrangler secrets historically (e.g. `SUPABASE_KEY` / service role / pepper checkboxes). Phase 4 documents the four-secret matrix and smoke; it does not mutate Cloudflare vault contents.

**Deferred to:** Operators following `context/deployment/deploy-plan.md` Phase 4 checkboxes.
