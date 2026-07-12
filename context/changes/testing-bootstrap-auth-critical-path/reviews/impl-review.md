<!-- IMPL-REVIEW-REPORT -->
# Implementation Review: Bootstrap + Auth Critical Path Test Rollout

- **Plan**: context/changes/testing-bootstrap-auth-critical-path/plan.md
- **Scope**: All 4 phases (full plan review)
- **Date**: 2026-07-12
- **Verdict**: REJECTED
- **Findings**: 2 critical, 4 warnings, 2 observations

## Verdicts

| Dimension | Verdict |
|-----------|---------|
| Plan Adherence | FAIL |
| Scope Discipline | WARNING |
| Safety & Quality | FAIL |
| Architecture | PASS |
| Pattern Consistency | WARNING |
| Success Criteria | FAIL |

## Findings

### F1 — Phase 3 deliverables uncommitted; clean checkout is broken

- **Severity**: ❌ CRITICAL
- **Impact**: 🔬 HIGH — architectural stakes; think carefully before deciding
- **Dimension**: Plan Adherence
- **Location**: tests/fixtures/, tests/helpers/require-supabase.ts, context/changes/testing-bootstrap-auth-critical-path/deferrals.md
- **Detail**: Commits `172c51d`–`26210bc` land Phase 4 API tests that import `tests/fixtures/constants`, `tests/fixtures/seed-children`, and `tests/helpers/require-supabase`, but `git ls-tree HEAD -- tests/` lists only `container.ts` and `setup/integration.ts`. Phase 3 files exist on disk (untracked) and pass locally, yet a clean clone at `26210bc` cannot resolve those imports. Progress marks Phase 3 manual steps `[x]` without commit SHAs (unlike Phases 1, 2, 4).
- **Fix**: Commit the Phase 3 gap in one follow-up commit: `tests/fixtures/*`, `tests/helpers/require-supabase.ts`, `deferrals.md`, and any dependent helpers (`test-env.ts`, `integration-smoke.test.ts`) already wired by the working tree.
  - Strength: Restores reproducible checkout; aligns git history with plan Progress and Phase 4 imports.
  - Tradeoff: Requires a new commit after the epilogue commit `28d2216`; plan Progress SHAs for Phase 3 should be appended.
  - Confidence: HIGH — `git status` and `git ls-tree` confirm the gap.
  - Blind spot: None significant.
- **Decision**: FIXED — committed Phase 3 gap in 84691b6

- **Severity**: ❌ CRITICAL
- **Impact**: 🔬 HIGH — architectural stakes; think carefully before deciding
- **Dimension**: Safety & Quality
- **Location**: tests/helpers/require-supabase.ts:7-45, tests/setup/integration.ts:14-48
- **Detail**: Plan requires local-only gating (`plan.md:203`). `requireSupabase()` checks env presence and HTTP reachability only — it does not assert `SUPABASE_URL` is localhost. A `.env.test.local` override pointing at staging/production passes the guard; `resetDatabase()` still runs locally while `seedTestChildren(admin)` and signup/session tests perform admin writes against the remote URL (`deleteUser`, `createUser`, profile inserts).
- **Fix**: Add `assertLocalSupabaseUrl(SUPABASE_URL)` in `requireSupabase()` / `runSetup()` rejecting non-localhost hostnames (allow `127.0.0.1`, `localhost`; reject `*.supabase.co` and other remote hosts) before any admin client or seed runs.
  - Strength: Matches plan's "local-only" contract; prevents accidental remote mutation during integration runs.
  - Tradeoff: Developers using non-default local URLs must extend the allowlist explicitly.
  - Confidence: HIGH — guard is a small, testable function at a single choke point.
  - Blind spot: Custom Docker hostnames (e.g. `host.docker.internal`) may need explicit allowlisting later.
- **Decision**: FIXED — added localhost guard to require-supabase.ts

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Success Criteria
- **Location**: src/pages/api/practice/complete.test.ts:21-31
- **Detail**: Progress marks 4.3 (`npm run lint` passes) as `[x]`, but `npm run lint` exits 1: `@typescript-eslint/no-deprecated` on `createServerClient` cookie shape and `@typescript-eslint/no-empty-function` on `setAll() {}`. Production `src/lib/supabase.ts` uses the non-deprecated `getAll`/`setAll` pattern correctly; the test helper uses a no-op `setAll` for a read-only RLS probe.
- **Fix**: Mirror production cookie handling in the test helper (implement `setAll` with a no-op body that satisfies the linter, e.g. `setAll(_cookies) { /* read-only client */ }` with an eslint-disable comment scoped to the test-only read-only case), or extract a shared test client factory from `tests/helpers/`.
- **Decision**: FIXED — extracted `tests/helpers/ssr-client-from-cookies.ts` reusing production `createClient`

- **Severity**: ⚠️ WARNING
- **Impact**: 🔎 MEDIUM — real tradeoff; pause to reason through it
- **Dimension**: Safety & Quality
- **Location**: tests/setup/integration.ts:11-12, 52-54
- **Detail**: `setupPromise` is a process-lifetime singleton; first `setupIntegration()` runs `db reset` + seed, subsequent calls in the same Vitest process reuse cached state. Watch-mode reruns do not reset the DB, so tests depending on a clean slate can flake or pass with stale data.
- **Fix A ⭐ Recommended**: Document in `deferrals.md` or test README that integration tests require `vitest run` (not watch) for a clean DB; add a one-line comment on `setupPromise`.
  - Strength: Zero code risk; matches plan's local-only, single-run expectation.
  - Tradeoff: Watch mode remains misleading for integration files.
  - Confidence: HIGH — plan already targets `npm run test:run`.
  - Blind spot: Developers may still run `vitest` interactively on API tests.
- **Fix B**: Export `resetIntegrationState()` and call from Vitest `globalSetup`/`teardown` or per-file `afterAll`.
  - Strength: Watch mode becomes usable for integration tests.
  - Tradeoff: Adds complexity; repeated `db reset` slows watch loops.
  - Confidence: MEDIUM — needs careful Vitest lifecycle wiring.
  - Blind spot: Parallel file execution already disabled via `fileParallelism: false`.
- **Decision**: FIXED via Fix A — documented in deferrals.md

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: src/pages/api/auth/signup.test.ts:60-74
- **Detail**: Valid-signup case creates user `testc` and never cleans up. Combined with F4's cached setup, watch reruns can fail on duplicate username redirect instead of success.
- **Fix**: Delete `testc` in `afterAll` via admin client, or use a per-run unique username (e.g. `testc-${Date.now()}`).
- **Decision**: SKIPPED

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Scope Discipline
- **Location**: tests/helpers/test-env.ts, tests/integration-smoke.test.ts, package.json:18
- **Detail**: Sensible extras not in plan or commits: shared `test-env.ts` (Phase 2 triage fix), `integration-smoke.test.ts` (infra verification), and `test:integration` script expanded to `vitest run tests src/pages/api` (committed script is `vitest run src/pages/api` only). Working tree is ahead of git; epilogue commit `28d2216` closed the plan without these files.
- **Fix**: Include in the Phase 3 commit batch (F1) or split into a small chore commit; update `package.json` script intentionally.
- **Decision**: SKIPPED — resolved by F1 commit (84691b6)

- **Severity**: 👁️ OBSERVATION
- **Impact**: 🔎 MEDIUM — real tradeoff; pause to reason through it
- **Dimension**: Pattern Consistency
- **Location**: src/lib/child-auth.test.ts:62-64, 132-134
- **Detail**: Carried from Phase 2 review (F3, SKIPPED). `vi.doMock("astro:env/server")` returns only `{ AUTH_PEPPER }`; transitive `supabase-admin.ts` imports see undefined `SUPABASE_URL`/`SUPABASE_SERVICE_ROLE_KEY`. Safe today because mocked tests never call admin paths.
- **Fix**: Use `vi.importActual("astro:env/server")` and override only `AUTH_PEPPER`.
- **Decision**: SKIPPED

- **Severity**: 👁️ OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Plan Adherence
- **Location**: vitest.setup.ts, plan.md Phase 1 addendum
- **Detail**: Custom `parseEnvFile()` instead of Vite `loadEnv` — already documented in plan addendum and Phase 1 review (F1, FIXED-via-plan). Working tree refactors to `tests/helpers/test-env.ts` (uncommitted); behavior equivalent.
- **Fix**: No action — accept documented deviation; commit `test-env.ts` with F1 batch.
- **Decision**: SKIPPED — accept documented deviation

| Command | Result | Notes |
|---------|--------|-------|
| `npm run test:unit` | PASS | 29/29 tests, ~2.7s, exit 0 |
| `npm run test:integration` | PASS | 13/13 tests (with local Supabase + uncommitted fixtures), ~133s |
| `npm run test:run` | PASS | 42/42 tests, exit 0 |
| `npm run lint` | **FAIL** | 2 errors in `complete.test.ts` (`no-deprecated`, `no-empty-function`); 1 pre-existing warning in `signup.ts` |
| `npm run build` | PASS | exit 0 |

## Manual Verification Evidence

| Item | Progress | Evidence |
|------|----------|----------|
| 4.5 Sign-in error parity | [x] | `signin.test.ts` byte-identical parity test (lines 57–81) |
| 4.6 Cross-user RLS blocked | [x] | `complete.test.ts` RLS insert case (lines 64–81) |
| 4.7 deferrals.md complete | [x] on disk | File exists untracked; not in git at HEAD |
| 3.4 seedTestChildren in Studio | [x] | Functional locally; fixture files uncommitted |
| 3.5 Skip message when Supabase down | [x] | `describe.skipIf(!supabaseUp)` pattern verified |
