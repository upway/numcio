<!-- IMPL-REVIEW-REPORT -->
# Implementation Review: Bootstrap + Auth Critical Path Test Rollout

- **Plan**: context/changes/testing-bootstrap-auth-critical-path/plan.md
- **Scope**: Phase 2 of 4
- **Date**: 2026-07-12
- **Verdict**: NEEDS ATTENTION
- **Findings**: 0 critical, 3 warnings, 2 observations

## Verdicts

| Dimension | Verdict |
|-----------|---------|
| Plan Adherence | WARNING |
| Scope Discipline | WARNING |
| Safety & Quality | PASS |
| Architecture | PASS |
| Pattern Consistency | WARNING |
| Success Criteria | PASS |

## Findings

### F1 — Env mocking broader than plan specifies

- **Severity**: 👁️ OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Plan Adherence
- **Location**: src/lib/child-auth.test.ts:61-78, 132-138
- **Detail**: Plan contract says use `vi.stubEnv` only for the `deriveInternalPassword` throw path. Implementation uses `vi.doMock("astro:env/server")` for `isAuthPepperConfigured` false/32-char boundary tests as well. Technique is appropriate (`AUTH_PEPPER` resolves via `astro:env/server`, not raw `process.env`); behavior matches intent.
- **Fix**: Accept as documented deviation — add a one-line Phase 2 addendum noting `vi.doMock` replaces `vi.stubEnv` for Astro env modules.
- **Decision**: SKIPPED

### F2 — restoreTestEnv duplicates vitest.setup.ts env parsing

- **Severity**: ⚠️ WARNING
- **Impact**: 🔎 MEDIUM — real tradeoff; pause to reason through it
- **Dimension**: Pattern Consistency
- **Location**: src/lib/child-auth.test.ts:9-32
- **Detail**: `restoreTestEnv()` re-implements `parseEnvFile()` + `setGetEnv()` logic already in `vitest.setup.ts` (Phase 1 documented the setup-file parser intentionally). Two sources of truth for test env bootstrap; Phase 3 will add more test infrastructure under `tests/helpers/`.
- **Fix**: Extract shared `applyTestEnv()` helper (e.g. `tests/helpers/test-env.ts`) used by both `vitest.setup.ts` and `child-auth.test.ts` teardown.
  - Strength: Single env contract for all test files; aligns with Phase 3 fixture/helper structure.
  - Tradeoff: Small refactor touching Phase 1 setup file; must verify no Vitest prebundle regression.
  - Confidence: HIGH — mechanical extraction, no behavior change.
  - Blind spot: None significant.
- **Decision**: FIXED — extracted `tests/helpers/test-env.ts` shared by `vitest.setup.ts` and `child-auth.test.ts`

### F3 — Partial astro:env/server mock omits sibling exports

- **Severity**: ⚠️ WARNING
- **Impact**: 🔎 MEDIUM — real tradeoff; pause to reason through it
- **Dimension**: Safety & Quality
- **Location**: src/lib/child-auth.test.ts:62-64, 72-74, 132-134
- **Detail**: `vi.doMock("astro:env/server")` returns only `{ AUTH_PEPPER }`. `child-auth.ts` transitively imports `supabase-admin.ts`, which reads `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` from the same module — they become `undefined` under mock. Safe today because mocked tests never call `lookupChildByUsername`, but fragile if future tests exercise admin paths after a mock.
- **Fix**: Use `vi.importActual("astro:env/server")` and override only `AUTH_PEPPER` in the mock factory.
  - Strength: Preserves all four env exports; mock tests remain isolated without breaking transitive imports.
  - Tradeoff: Slightly more verbose mock factory; must handle async `importActual`.
  - Confidence: HIGH — standard Vitest pattern for partial module mocks.
  - Blind spot: None significant.
- **Decision**: SKIPPED

### F4 — Uncommitted child-auth.ts refactor in working tree

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Scope Discipline
- **Location**: src/lib/child-auth.ts:45-52
- **Detail**: Commit `6c729da` contains only the two test files + plan Progress update. Working tree has an uncommitted refactor in `deriveInternalPassword` that inlines `AUTH_PEPPER` instead of calling `isAuthPepperConfigured()`. Behaviorally equivalent (tests pass with both versions) but creates drift between committed tests and production code on disk.
- **Fix**: Commit the `child-auth.ts` refactor alongside Phase 2, or revert if unintentional.
- **Decision**: SKIPPED

### F5 — Extra tests beyond Phase 2 contract

- **Severity**: 👁️ OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Scope Discipline
- **Location**: src/lib/child-auth.test.ts:111-114, 124-128
- **Detail**: Plan contract lists round-trip for hash/verify and throw path for `deriveInternalPassword`. Implementation also adds `verifyPicturePassword` mismatch rejection and `deriveInternalPassword` stability/normalization tests. Beneficial coverage, not harmful scope creep.
- **Fix**: No action required — keep extra cases as added safety net.
- **Decision**: SKIPPED

## Automated Verification Results

| Command | Result | Notes |
|---------|--------|-------|
| `npm run test:unit` | PASS | 29/29 tests, exit 0 (19 validator + 10 child-auth) |
| `npm run lint` | PASS | 0 errors (1 pre-existing `no-console` warning in `signup.ts`, out of Phase 2 scope) |

## Manual Verification Evidence

| Item | Progress | Evidence |
|------|----------|----------|
| 2.3 Unit suite < 5s without Supabase | [x] | `npm run test:unit` completed in 1.70s; no Supabase dependency |
