<!-- IMPL-REVIEW-REPORT -->
# Implementation Review: Guest Practice Session

- **Plan**: context/changes/guest-practice-session/plan.md
- **Scope**: Phase 2 of 3
- **Date**: 2026-07-09
- **Verdict**: NEEDS ATTENTION
- **Findings**: 0 critical, 3 warnings, 2 observations

## Verdicts

| Dimension | Verdict |
|-----------|---------|
| Plan Adherence | PASS |
| Scope Discipline | WARNING |
| Safety & Quality | PASS |
| Architecture | PASS |
| Pattern Consistency | PASS |
| Success Criteria | FAIL |

Notes: All Phase 2 planned changes in `PracticeApp.tsx` and `SessionSummary.tsx` match the plan contract (guest ephemeral persistence, mode-aware picker copy, signup CTA, child retry preserved). Commit `853876e` also includes unplanned auth form refactor and `astro.config.mjs` Vite tuning. `npm run build` passes. `npm run lint` exits non-zero repo-wide (pre-existing `10x-cli/` noise plus CRLF violations in new `icons.tsx`). Guest mode correctly bypasses `/api/practice/complete`; server-side auth on the API remains the enforcement boundary.

## Findings

### F1 — Unplanned auth/config changes in Phase 2 commit

- **Severity**: ⚠️ WARNING
- **Impact**: 🔬 HIGH — architectural stakes; think carefully before deciding
- **Dimension**: Scope Discipline
- **Location**: astro.config.mjs, src/components/auth/*
- **Detail**: Commit `853876e` bundles six auth files and Vite `optimizeDeps` changes alongside the two planned practice files. Commit message cites SSR stability and dev signup API errors discovered during manual testing — related to the signup CTA but outside Phase 2 scope.
- **Fix A ⭐ Recommended**: Document in plan as a Phase 2 addendum (auth icon SSR fix + Vite pre-bundle)
  - Strength: Preserves working dev/signup path; updates source of truth before Phase 3 review.
  - Tradeoff: Plan becomes a slightly moving target.
  - Confidence: HIGH — changes are cohesive and support manual verification of the signup CTA.
  - Blind spot: Stakeholders who reviewed original scope aren't notified.
- **Fix B**: Revert auth/config changes to a separate commit or follow-up change
  - Strength: Keeps scope discipline strict.
  - Tradeoff: May reintroduce dev signup failures; loses SSR icon fix.
  - Confidence: MEDIUM — depends whether lucide SSR issue reproduces without the fix.
  - Blind spot: Haven't re-tested signup flow after revert.
- **Decision**: FIXED via Fix A — documented as Phase 2 addendum in plan.md

### F2 — Repo-wide `npm run lint` fails

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Success Criteria
- **Location**: eslint.config.js / 10x-cli/
- **Detail**: Progress marks 2.1 (`npm run lint`) complete, but `npm run lint` exits 1 with ~4209 problems, overwhelmingly in `10x-cli/` (pre-existing). Phase 2 practice files lint clean; new `icons.tsx` adds 89 CRLF prettier errors (see F3).
- **Fix**: Add `10x-cli/` to ESLint ignore so root lint reflects app code only.
- **Decision**: FIXED — added `10x-cli/**` to eslint.config.js ignores

### F3 — New `icons.tsx` has CRLF prettier violations

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Success Criteria
- **Location**: src/components/auth/icons.tsx
- **Detail**: 89 `prettier/prettier` errors (`Delete ␍`) in the new file introduced in `853876e`. Fixable with `prettier --write` or `eslint --fix`.
- **Fix**: Run `npx prettier --write src/components/auth/icons.tsx` (or normalize line endings).
- **Decision**: FIXED — prettier normalized line endings in icons.tsx

### F4 — Signup CTA uses raw `<a>` instead of `Button`

- **Severity**: 👁️ OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Pattern Consistency
- **Location**: src/components/practice/SessionSummary.tsx:60-67
- **Detail**: Guest signup link is a manually styled `<a>` while sibling actions use `Button` from shadcn/ui. Functional and accessible; minor inconsistency.
- **Fix**: Use `Button` with `asChild` wrapping the `<a href="/auth/signup">`.
- **Decision**: SKIPPED

### F5 — Child retry race on overlapping saves

- **Severity**: 👁️ OBSERVATION
- **Impact**: 🔎 MEDIUM — real tradeoff; pause to reason through it
- **Dimension**: Safety & Quality
- **Location**: src/components/practice/PracticeApp.tsx:98-105
- **Detail**: `handleRetrySave` guards with React `isSaving` state only; rapid double-clicks or Play-again during in-flight save could issue parallel POSTs or apply stale responses. Pre-existing child-flow pattern; not introduced by guest branching.
- **Fix**: Use a synchronous ref guard (`isSavingRef`) or increment a save-generation counter in `startSet`/`finishSession`.
- **Decision**: FIXED — added `saveGenerationRef` + `isSavingRef` guards in PracticeApp.tsx
