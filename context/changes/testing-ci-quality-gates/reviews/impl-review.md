<!-- IMPL-REVIEW-REPORT -->
# Implementation Review: CI Quality Gates — Implementation Plan

- **Plan**: context/changes/testing-ci-quality-gates/plan.md
- **Scope**: Phases 1–3 of 3 (full plan)
- **Date**: 2026-07-29
- **Verdict**: REJECTED
- **Findings**: 1 critical, 2 warnings, 3 observations

## Verdicts

| Dimension | Verdict |
|-----------|---------|
| Plan Adherence | PASS |
| Scope Discipline | WARNING |
| Safety & Quality | WARNING |
| Architecture | WARNING |
| Pattern Consistency | PASS |
| Success Criteria | FAIL |

## Findings

### F1 — CI triggers on `master` but default branch is `main`

- **Severity**: ❌ CRITICAL
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Success Criteria
- **Location**: `.github/workflows/ci.yml:5-7`
- **Detail**: Desired end state is “CI on every PR/push.” Repo default branch is `main` (`gh repo view` → `defaultBranchRef: main`); workflow `on.push` / `on.pull_request` listen only to `master`. GitHub Actions history is empty (`total_count: 0`). Local branch is `main`, ahead of `origin/main` by 46 commits (workflow not on remote yet). Even after push to `main`, these quality gates will never run. Pre-existing trigger text was preserved while this change made it the load-bearing gate for risk #6. Plan/docs also say `master` (plan flaw relative to the real remote).
- **Fix**: Change `branches: [master]` to `branches: [main]` in `.github/workflows/ci.yml` (and align CLAUDE.md / AGENTS.md / plan wording that still say master).
  - Strength: One-line workflow fix unblocks the entire Phase 4 gate on the actual default branch.
  - Tradeoff: Docs that still say “master” need a small sync pass.
  - Confidence: HIGH — confirmed via `gh repo view` and zero Actions runs.
  - Blind spot: None significant for branch naming; still need a green run after push to prove integration executes.
- **Decision**: FIXED

### F2 — Manual Progress 2.4 checked without Actions evidence

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Success Criteria
- **Location**: `context/changes/testing-ci-quality-gates/plan.md` Progress 2.4
- **Detail**: Progress marks “Confirm Actions log shows integration tests passed (not skipped)” as `[x]` with SHA `b8f8dd4`, but commits are not on `origin/main` and the repo has never recorded an Actions run. Local automated checks (`test:config-smoke`, `test:unit`, negative allowlist probe) pass; CI execution of integration is unverified.
- **Fix**: After F1 + push, re-check Actions logs for real `test:integration` pass (not skip), then leave 2.4 checked; or reopen 2.4 as `[ ]` until that evidence exists.
- **Decision**: FIXED

### F3 — Supabase reachability `fetch` has no timeout

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: `tests/helpers/require-supabase.ts:36-41` (used by `tests/integration-ci-guard.test.ts:7`)
- **Detail**: Fail-closed CI depends on `isSupabaseReachable()`. `fetch` has no `AbortSignal`/timeout. Connection refused fails fast; a hung Docker/network path can sit until job `timeout-minutes: 20`. Helper is pre-existing; this change made it CI-critical.
- **Fix**: Add `signal: AbortSignal.timeout(10_000)` (or similar) to the probe `fetch`.
- **Decision**: FIXED

### F4 — No post-`supabase start` health retry in CI

- **Severity**: 👁️ OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: `.github/workflows/ci.yml:24-26`
- **Detail**: Plan listed health wait as optional; risk table mentioned “retry once if needed.” Workflow goes straight from `npx supabase start` to `test:integration`. Fail-closed prevents fake-green; brief ready-gap can still yield flaky red.
- **Fix**: Optional short `supabase status` / curl retry loop before integration; skip if `supabase start` already blocks until ready in practice.
- **Decision**: SKIPPED

### F5 — Unplanned but benign doc sync extras

- **Severity**: 👁️ OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Scope Discipline
- **Location**: `CLAUDE.md`, `context/deployment/README.md`
- **Detail**: Not in Phase “Changes Required” file list. Edits only mirror CI/test + four-secret wording. No feature creep; out-of-scope list respected (no e2e CI, no prod vault APIs).
- **Fix**: No code change required; optional plan footnote noting doc mirrors.
- **Decision**: SKIPPED

### F6 — Config-smoke Astro/deploy checks use loose `.includes(key)`

- **Severity**: 👁️ OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: `scripts/config-smoke.mjs:45-47` (and deploy-plan loop)
- **Detail**: `.env.example` requires `${key}=`; Astro/deploy-plan only require substring presence. A comment could satisfy the check after a real schema removal. Acceptable for a light gate; not false-green today.
- **Fix**: Tighten to schema-shaped patterns if smoke false-greens become an issue; otherwise accept.
- **Decision**: SKIPPED
