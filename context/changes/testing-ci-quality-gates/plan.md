# CI Quality Gates — Implementation Plan

## Overview

Close test-plan Phase 4 / risk **#6**: every PR runs unit + integration tests and a config smoke that makes env and migration assumptions explicit for test-to-prod promotion. Keep Playwright e2e **local-only** (cost × signal); document that decision and reconcile §5.

## Current State Analysis

- CI (`.github/workflows/ci.yml`) runs `astro sync` → lint → build with `SUPABASE_URL` / `SUPABASE_KEY` only — no Vitest, no config smoke, no Supabase service.
- Local scripts already exist: `test:unit`, `test:integration`, `test:run`, `test:e2e`.
- Unit tests run anywhere via committed `.env.test`. Integration tests `describe.skipIf(!supabaseUp)` — without Docker they skip and exit 0 (**fake green** if added to CI naively).
- Runtime needs four secrets; deploy-plan / infrastructure / README still mostly document two; README claims “no migrations” while two migration files exist.
- Phase 3 deferred e2e CI to Phase 4; risk #6 cheapest layer is vitest + build + config smoke, not browser e2e.

### Key Discoveries (from research)

- Integration helpers **refuse remote URLs** — CI must start **local** Supabase via Docker, not reuse hosted GitHub secrets for DB tests.
- Build still only needs URL+KEY for Astro env validation; unit/integration use `.env.test` local demo JWTs.
- `config-status.ts` is a runtime UI banner, not a CI gate.
- §5 “e2e required after Phase 3” contradicts Phase 3 deferral — Phase 4 must reconcile.

## Desired End State

1. **CI on every PR/push to master:** lint → config smoke → unit → integration (Docker Supabase) → build.
2. **`npm run test:config-smoke`** asserts `.env.example` + Astro schema list all four secrets, expected migration files exist, deploy-plan documents hosted apply-before-promote and four-secret Wrangler checklist — **no network to prod**.
3. **Deploy docs** list all four runtime secrets; migration-before-Worker-deploy is explicit; README migration line fixed.
4. **E2e stays local**; deferrals + test-plan §5 updated; Phase 4 marked complete; §6 cookbook has a CI subsection.
5. Anti-pattern avoided: no e2e against real prod; no silent skip-as-pass for integration in CI.

## What We're NOT Doing

- Required Playwright e2e job in CI (deferred; document cost × signal).
- E2e against hosted/production Supabase.
- Calling `wrangler secret list` or Cloudflare APIs from CI smoke.
- Making Astro env fields required (would break local optional-config UX).
- Auto-deploy / Workers Builds wiring (roadmap NUM-14 / deploy-plan Phase 5).
- Fixing prod vault gaps (e.g. historical missing `SUPABASE_KEY`) beyond documentation.
- Rate-limit / timing auth work (Phase 1 deferrals).

## Implementation Approach

Three phases: (1) config smoke + env/migration docs, (2) CI workflow with unit + Docker integration, (3) test-plan cookbook + e2e deferral notes. Fail-closed: when `CI=1`, integration must not skip — if Supabase is unreachable after start, fail the job.

## Critical Implementation Details

**Fake-green prevention:** In CI, after `supabase start`, run `test:integration`. Add a small guard (env `CI=1` or `REQUIRE_INTEGRATION=1`) so if `isSupabaseAvailable()` is false, Vitest fails instead of skipping all suites — either in `tests/helpers/require-supabase.ts` or a one-line CI step that probes `/rest/v1/` before tests.

**Local stack in Actions:** Use official Supabase CLI (already a devDependency). Typical pattern on `ubuntu-latest`:

```yaml
- run: npx supabase start
- run: npm run test:integration
  env:
    # Prefer committed .env.test via vitest.setup; do not inject hosted secrets here
```

Integration `db reset` runs inside `setupIntegration()`. Job timeout should allow start + reset (~5–10 min headroom).

**Config smoke allowlist:** Expected migrations:

- `20260627120000_child_domain_schema.sql`
- `20260708120000_guest_practice_anon_select.sql`

New migration files must update the allowlist (forces explicit review) **or** smoke only checks “≥ these two exist” — prefer **allowlist exact match** so silent new migrations without doc update fail CI (schema assumptions explicit).

**Secrets matrix update:** Extend `context/deployment/deploy-plan.md` frontmatter + table to four names. Note: CI build secrets remain URL+KEY only; runtime Wrangler vault needs all four. GitHub secrets for integration are **not** required when using local Docker + `.env.test`.

**§5 e2e row:** Change to: local required after Phase 3; CI membership deferred (cost × signal) — see Phase 4 deferrals.

---

## Phase 1: Config Smoke + Env/Schema Docs

### Overview

Add a zero-network config smoke script and update deploy/README docs so four secrets and migration-before-promote are explicit.

### Changes Required

#### 1. Config smoke script

**File**: `scripts/config-smoke.mjs` (new)

**Intent**: Cheap gate for risk #6 documentation/schema assumptions.

**Contract**:

- Assert `.env.example` contains `SUPABASE_URL`, `SUPABASE_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `AUTH_PEPPER`
- Assert `astro.config.mjs` mentions the same four keys
- Assert `supabase/migrations/` contains exactly the expected allowlist (sorted); fail on missing or unexpected `.sql` files
- Assert `supabase/seed.sql` exists
- Assert `context/deployment/deploy-plan.md` mentions all four secret names and contains a hosted migration apply-before-promote instruction (regex / section)
- Exit non-zero on any failure; print clear FAIL lines

#### 2. npm script

**File**: `package.json`

**Contract**: `"test:config-smoke": "node scripts/config-smoke.mjs"`

#### 3. Deploy-plan secrets + migration step

**File**: `context/deployment/deploy-plan.md`

**Intent**: Close the two-secret blind spot and sequence schema apply.

**Contract**:

- Frontmatter `secrets` lists all four
- Secrets matrix table includes `SUPABASE_SERVICE_ROLE_KEY` and `AUTH_PEPPER` on `.dev.vars` and Wrangler; GitHub CI build row stays URL+KEY with a note that the other two are runtime-only
- Phase 2 (or adjacent): checkbox/step — apply `supabase/migrations` to hosted (`supabase db push` / linked project) **before** Worker deploy when migrations change
- Quick command reference includes `wrangler secret put` for service role + pepper

#### 4. README fix

**File**: `README.md`

**Contract**: Remove/replace stale “No database tables or migrations are required”; point at `supabase/migrations/` and deploy-plan; document all four env vars for child auth.

#### 5. Optional checklist file

**File**: `context/deployment/wrangler-secrets.checklist.md` (new) **or** embed checklist in deploy-plan only

**Intent**: Smoke target for Wrangler secret **names** (no values). Prefer a short dedicated checklist if deploy-plan is already large; otherwise smoke scans deploy-plan only. Pick **deploy-plan only** to avoid doc sprawl unless smoke clarity needs a dedicated file.

### Success Criteria

#### Automated Verification

- `npm run test:config-smoke` exits 0 after docs updated
- Intentionally removing a migration name from disk (or adding unexpected `.sql`) fails smoke

#### Manual Verification

- Deploy-plan matrix readable; four secrets obvious for prod setup

**Implementation Note**: After Phase 1 automated verification passes, proceed to Phase 2 (CI) without waiting — docs are prerequisites for smoke, not a separate human gate beyond PR review.

---

## Phase 2: CI Workflow — Unit + Integration

### Overview

Extend `.github/workflows/ci.yml` so PRs cannot merge without config smoke, unit, and real integration (local Supabase in Docker).

### Changes Required

#### 1. Workflow steps

**File**: `.github/workflows/ci.yml`

**Intent**: Enforce §5 unit + integration gate.

**Contract** (order):

1. checkout, setup-node 22, npm ci, astro sync (existing)
2. `npm run lint` (existing)
3. `npm run test:config-smoke`
4. `npm run test:unit`
5. Start local Supabase (`npx supabase start`); optional health wait
6. `npm run test:integration` (uses `.env.test` via vitest setup)
7. `npm run build` with existing `SUPABASE_URL` / `SUPABASE_KEY` secrets

Keep a **single job** unless start time forces a split; prefer one job for simpler required checks.

Job `timeout-minutes: 20` (or similar) to absorb Supabase start + db reset.

#### 2. Fail-closed integration

**File**: `tests/helpers/require-supabase.ts` and/or CI step

**Intent**: In CI, unreachable Supabase must fail the job.

**Contract**: When `process.env.CI === "true"` (GitHub sets this), if `isSupabaseAvailable()` is false at the start of any integration test file, throw / `expect.fail` rather than `skipIf`. Simplest approach: shared top-level in each file is fragile — prefer one helper:

```ts
export async function assertIntegrationReady(): Promise<void> {
  if (await isSupabaseAvailable()) return;
  if (process.env.CI === "true") {
    throw new Error(`CI requires local Supabase. ${SUPABASE_SKIP_MESSAGE}`);
  }
}
```

Call from `setupIntegration` / or replace skip pattern with: skip only when not CI; in CI call assert then run.

**Preferred pattern:** Keep `describe.skipIf(!supabaseUp)` for local DX, **and** add in each integration file (or a shared `tests/setup/ci-integration-guard.ts` imported first):

```ts
if (process.env.CI === "true" && !supabaseUp) {
  throw new Error(...);
}
```

Or a dedicated `tests/integration-ci-guard.test.ts` that always runs and fails in CI when unavailable — cheaper than editing every suite.

#### 3. Docker on Actions

**Contract**: `ubuntu-latest` provides Docker. Supabase CLI from `node_modules` (`npx supabase start`). No extra GitHub secrets for service role/pepper for tests.

### Success Criteria

#### Automated Verification

- Push/PR: workflow green with unit + integration actually executing (not all skipped)
- Config smoke fails the job if migrations allowlist drifts
- Build still works with existing two secrets

#### Manual Verification

- Confirm Actions log shows integration tests **passed**, not skipped
- Local `npm run test:unit` / `test:config-smoke` still work without Docker

---

## Phase 3: Test-Plan Cookbook + E2e Deferral

### Overview

Mark Phase 4 complete; document CI patterns; explicitly defer e2e CI.

### Changes Required

#### 1. test-plan.md §3 / §5 / §6

**File**: `context/foundation/test-plan.md`

**Contract**:

- §3 Phase 4 → `complete`, change folder path set
- §5 unit + integration → `required` (not “after Phase 4”)
- §5 e2e → local required after Phase 3; **CI not required** (deferred — cost × signal); link deferrals
- §5 pre-prod smoke → document light gate = config smoke + deploy-plan checklist (still not e2e against prod)
- §6 new subsection **6.x Adding CI / config smoke** (or extend 6.1–6.2): how CI runs unit/integration; `test:config-smoke`; migration allowlist update rule
- Refresh “Last updated” date

#### 2. Deferrals

**File**: `context/changes/testing-ci-quality-gates/deferrals.md` (new)

**Contract**: Document deferred required e2e CI (cost, Docker+Chromium, fake-green skip risk); optional future light/nightly job sketch; no e2e against prod.

#### 3. Phase 3 deferrals cross-link

**File**: `context/changes/testing-mobile-smoke-single-viewport/deferrals.md`

**Contract**: Update “CI e2e gate” section — Phase 4 decided **defer**; point to new deferrals file.

#### 4. change.md status

**File**: `context/changes/testing-ci-quality-gates/change.md`

**Contract**: Advance status through implementing → impl_reviewed as implement skill requires; `updated` date.

### Success Criteria

#### Automated Verification

- Config smoke still passes after cookbook edits (if it scans deploy-plan only)
- Lint on touched md/yml/ts if applicable

#### Manual Verification

- test-plan Phase 4 row reads complete; §5 e2e wording matches deferral

---

## Testing Strategy

| Layer | What |
|-------|------|
| Config smoke | Self-test: run script; mutate allowlist temporarily in a branch to see fail (optional) |
| Unit | Existing suite in CI |
| Integration | Existing API suites against Actions Supabase |
| E2e | Out of scope for CI; local only |

## Open Risks & Assumptions

| Risk | Mitigation |
|------|------------|
| `supabase start` slow/flaky on GHA | `timeout-minutes`; retry once if needed; pin CLI via package.json |
| Integration db reset fights parallel jobs | Single job, `fileParallelism: false` already |
| Allowlist friction for every new migration | Intentional — forces Phase 4 smoke update = explicit schema assumption |
| Hosted secrets still incomplete in real prod vault | Docs only; out of scope to fix Cloudflare vault from this change |

## Progress

### Phase 1: Config smoke + env/schema docs

#### Automated

- [x] 1.1 Add `scripts/config-smoke.mjs` + `test:config-smoke` script — b8f8dd4
- [x] 1.2 Update deploy-plan four-secret matrix + migration-before-promote — b8f8dd4
- [x] 1.3 Fix README stale migrations / env docs — b8f8dd4
- [x] 1.4 `npm run test:config-smoke` exits 0 — b8f8dd4

#### Manual

- [x] 1.5 Deploy-plan matrix readable; four secrets obvious for prod setup — b8f8dd4

### Phase 2: CI workflow — unit + integration

#### Automated

- [x] 2.1 Fail-closed CI integration guard — b8f8dd4
- [x] 2.2 Extend `.github/workflows/ci.yml` (smoke, unit, supabase, integration, build) — b8f8dd4
- [x] 2.3 Local `npm run test:unit` + `test:config-smoke` still pass — b8f8dd4

#### Manual

- [x] 2.4 Confirm Actions log shows integration tests passed (not skipped) after first PR/push — c66a5dc / run 30470627891

### Phase 3: Test-plan cookbook + e2e deferral

#### Automated

- [x] 3.1 Update test-plan §3/§5/§6; write deferrals; cross-link Phase 3 deferrals — b8f8dd4
- [x] 3.2 Config smoke still passes after doc edits — b8f8dd4

#### Manual

- [x] 3.3 test-plan Phase 4 row reads complete; §5 e2e wording matches deferral — b8f8dd4
