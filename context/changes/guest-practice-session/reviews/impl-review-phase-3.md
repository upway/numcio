<!-- IMPL-REVIEW-REPORT -->
# Implementation Review: Guest Practice Session

- **Plan**: context/changes/guest-practice-session/plan.md
- **Scope**: Phase 3 of 3
- **Date**: 2026-07-09
- **Verdict**: NEEDS ATTENTION
- **Findings**: 0 critical, 3 warnings, 1 observation

## Verdicts

| Dimension | Verdict |
|-----------|---------|
| Plan Adherence | PASS |
| Scope Discipline | WARNING |
| Safety & Quality | PASS |
| Architecture | PASS |
| Pattern Consistency | WARNING |
| Success Criteria | WARNING |

Notes: Phase 3 catalog empty-state contract is implemented in `PracticeApp.tsx` (`guestCatalogUnavailable` alert, session start blocked). `practice.astro` unchanged — empty arrays from failed SSR reads trigger the guest path correctly. `npm run lint` exits 0 (1 pre-existing `no-console` warning in `signup.ts`). `npm run build` passes. All Phase 3 changes live in the working tree only (not committed); Progress marks 3.1/3.2 `[x]` without commit SHA. Manual steps 3.3 and 3.4 remain unchecked. Timer-expiry → summary path is unchanged from Phase 2 and appears correct statically; manual 3.4 not yet verified.

## Findings

### F1 — Guest heading conflicts with unavailable alert

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Pattern Consistency
- **Location**: src/components/practice/PracticeApp.tsx:254-268
- **Detail**: When `guestCatalogUnavailable` is true, the page still renders the h1 "Pick a practice set" above the `role="alert"` "Practice unavailable" block. Screen readers and sighted users get conflicting instructions.
- **Fix**: When `guestCatalogUnavailable` is true, change the heading to "Practice unavailable" (or hide the picker heading).
- **Decision**: SKIPPED

- **Severity**: ⚠️ WARNING
- **Impact**: 🔎 MEDIUM — real tradeoff; pause to reason through it
- **Dimension**: Success Criteria
- **Location**: src/components/practice/PracticeApp.tsx (working tree vs 853876e)
- **Detail**: Progress marks 3.1 (`npm run lint`) and 3.2 (`npm run build`) complete with no commit SHA. The catalog empty-state UI and save-race guards exist only in uncommitted working-tree changes. Phase 2 review marked F5 (save-race fix) as FIXED, but commit `853876e` does not include `saveGenerationRef` / `isSavingRef`.
- **Fix**: Commit Phase 3 catalog changes (and save guards) with a descriptive message, then append the SHA to Progress steps 3.1–3.2.
- **Decision**: SKIPPED

### F3 — Save-generation guards outside Phase 3 plan

- **Severity**: ⚠️ WARNING
- **Impact**: 🔎 MEDIUM — real tradeoff; pause to reason through it
- **Dimension**: Scope Discipline
- **Location**: src/components/practice/PracticeApp.tsx:44-45, 66, 79, 89, 93, 108-117, 173
- **Detail**: `saveGenerationRef`, `isSavingRef`, and generation checks in `persistSession` / `handleRetrySave` / `startSet` are not in the Phase 3 plan. They address Phase 2 review F5 (child retry race) and are bundled with the catalog empty-state work in the same uncommitted diff.
- **Fix A ⭐ Recommended**: Document as a Phase 3 addendum (closes Phase 2 F5 observation) and commit together with catalog changes
  - Strength: Preserves cohesive fix; updates source of truth; one commit closes both items.
  - Tradeoff: Plan scope expands slightly.
  - Confidence: HIGH — guards directly implement the Phase 2 F5 recommended fix.
  - Blind spot: None significant.
- **Fix B**: Split into two commits — save guards first (referencing Phase 2 F5), catalog empty-state second
  - Strength: Strict phase attribution in git history.
  - Tradeoff: Two commits for tightly coupled file edits.
  - Confidence: HIGH — mechanically straightforward.
  - Blind spot: None significant.
- **Decision**: FIXED via Fix A — documented as Phase 3 addendum in plan.md

- **Severity**: 👁️ OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Plan Adherence
- **Location**: src/components/practice/PracticeApp.tsx:262 / src/pages/practice.astro:46
- **Detail**: Guest UI branches on `practiceSets.length === 0` vs `> 0` for two messages, but `practice.astro` only adds `targetSet` to `practiceSets` when `problems.length > 0`. Guests always see "Practice unavailable", never "No problems available yet". Harmless defensive code; minor drift from plan's two-message contract.
- **Fix**: Pass `targetSet` in `practice.astro` even when problems are empty, so the second message is reachable.
- **Decision**: FIXED — practice.astro now passes targetSet even when problems are empty
