<!-- IMPL-REVIEW-REPORT -->
# Implementation Review: Guest Practice Session

- **Plan**: context/changes/guest-practice-session/plan.md
- **Scope**: Phase 1 of 3
- **Date**: 2026-07-08
- **Verdict**: NEEDS ATTENTION
- **Findings**: 0 critical, 1 warning, 2 observations

## Verdicts

| Dimension | Verdict |
|-----------|---------|
| Plan Adherence | PASS |
| Scope Discipline | PASS |
| Safety & Quality | PASS |
| Architecture | PASS |
| Pattern Consistency | PASS |
| Success Criteria | WARNING |

Notes: All five Phase 1 planned files implemented in commit `ae1d9bd`. Middleware gate removed, guest CTAs added, catalog loads for anon users, anon RLS migration added, `mode` prop wired into `PracticeApp`. Benign EXTRA: context tooling files (`change.md`, `plan.md`, `plan-brief.md`). `npm run build` passes; Phase 1 source files lint clean. Repo-wide `npm run lint` fails on pre-existing `10x-cli/` errors (not introduced by this change). `npx supabase db push` could not be re-verified in this environment (project not linked); migration SQL matches plan contract and existing catalog policy patterns.

## Findings

### F1 — Repo-wide `npm run lint` fails

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Success Criteria
- **Location**: eslint.config.js / 10x-cli/
- **Detail**: Plan Progress marks 1.2 (`npm run lint`) complete, but `npm run lint` exits non-zero due to hundreds of errors in `10x-cli/` (unrelated submodule). Phase 1 changed files (`middleware.ts`, `index.astro`, `Topbar.astro`, `practice.astro`, `PracticeApp.tsx`) lint clean when targeted.
- **Fix**: Add `10x-cli/` to ESLint ignore (or a dedicated override) so root lint reflects app code only — matches how CI likely should behave for the Astro app.
- **Decision**: SKIPPED

### F2 — Guest picker shows "Hi, !"

- **Severity**: 👁️ OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Pattern Consistency
- **Location**: src/components/practice/PracticeApp.tsx:217-218
- **Detail**: Guest users (`username=""`) see "Hi, !" in the picker heading. Phase 2 plan item explicitly branches greeting on `mode`; Phase 1 only wired the prop as `_mode` (unused).
- **Fix**: Defer to Phase 2 as planned — branch heading on `mode` ("Pick a practice set" for guest, "Hi, {username}!" for child).
- **Decision**: SKIPPED

### F3 — Anon catalog RLS is fully open

- **Severity**: 👁️ OBSERVATION
- **Impact**: 🔎 MEDIUM — real tradeoff; pause to reason through it
- **Dimension**: Safety & Quality
- **Location**: supabase/migrations/20260708120000_guest_practice_anon_select.sql:7,13
- **Detail**: `using (true)` grants anon SELECT on all rows in `practice_sets` and `practice_problems`. Matches existing `avatars` / `password_images` catalog pattern; no PII in these tables; `practice_sessions` policies unchanged. Future restricted sets would need tighter policies.
- **Fix**: Accept for MVP — document that catalog tables are intentionally public-readable; tighten when non-public sets are added.
- **Decision**: FIXED
