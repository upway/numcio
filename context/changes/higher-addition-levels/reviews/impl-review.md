<!-- IMPL-REVIEW-REPORT -->
# Implementation Review: Higher Addition Levels Implementation Plan

- **Plan**: context/changes/higher-addition-levels/plan.md
- **Scope**: Phases 1–4 of 4 (full plan)
- **Date**: 2026-08-04
- **Verdict**: NEEDS ATTENTION → triage complete (all findings FIXED)
- **Findings**: 0 critical 2 warnings 3 observations (all FIXED)

## Verdicts

| Dimension | Verdict |
|-----------|---------|
| Plan Adherence | PASS |
| Scope Discipline | PASS |
| Safety & Quality | WARNING |
| Architecture | PASS |
| Pattern Consistency | PASS |
| Success Criteria | PASS |

## Findings

### F1 — Catalog smoke does not verify problem pools

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: tests/setup/integration.ts:28; tests/scripts/seed-playwright-database.mjs
- **Detail**: `verifyCatalogSeed` asserts the three `practice_sets` ids exist but never checks `practice_problems`. Empty or partial pools still pass smoke; Start buttons stay disabled and E2E fails later with a weaker signal. Plan Phase 4 asked for set-id smoke; problem counts were Phase 1 success criteria only at seed-review time.
- **Fix**: In both smoke paths, assert each of the three set ids has at least one (or ≥25) `practice_problems` row.
- **Decision**: FIXED

- **Severity**: ⚠️ WARNING
- **Impact**: 🔎 MEDIUM — real tradeoff; pause to reason through it
- **Dimension**: Safety & Quality
- **Location**: tests/e2e/helpers/practice-start.ts:40; src/components/practice/PracticeApp.tsx:54
- **Detail**: The archived S-02 landmine (wrong operands with correct `practice_set_id`) is correctly fixed in app code (`problemsForSet` → `startSession(pool)` + `activePoolRef`). E2E starts the Practice tier and only asserts the answer field appears. Warm-up operands (≤10) are a subset of Practice’s ≤20 bound, so a regression that reused Warm-up on Practice Start would still look “fine.” No unit test covers filter-by-`practice_set_id` / pool passed into `startSession`.
- **Fix A ⭐ Recommended**: Add a small unit test that filters a mixed catalog by set id and assert `startSession` / `problemsForSet` only keeps that set’s rows (and optionally that at least one operand is >10 for Practice fixtures).
  - Strength: Cheap, deterministic, targets the landmine without flaky browser timing.
  - Tradeoff: Does not exercise the full React → hook wiring in the browser.
  - Confidence: HIGH — plan already suggested covering a filter/subtitle helper; subtitle is covered, filter is not.
  - Blind spot: Hook integration still relies on PracticeApp wiring staying correct.
- **Fix B**: After Practice Start in E2E, assert at least one visible operand is in (10, 20] within a few advances/reshuffles.
  - Strength: End-to-end signal on the real UI path.
  - Tradeoff: Probabilistic if shuffle rarely surfaces >10 early; may need multiple answers or seed markers.
  - Confidence: MEDIUM — depends on shuffle and how operands are exposed in the DOM.
  - Blind spot: Haven’t confirmed how operands are labeled for assertion.
- **Decision**: FIXED via Fix A

### F3 — Practice tier locator depends on Tailwind layout classes

- **Severity**: 👁️ OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Pattern Consistency
- **Location**: tests/e2e/helpers/practice-start.ts:16
- **Detail**: `practiceTierStartButton` scopes rows with `div.flex.items-center.justify-between`. Title/subtitle text filters already disambiguate the Practice row; layout-class churn can break the middle-tier Start target. Auth E2E helpers prefer roles/text over utility classes.
- **Fix**: Drop the layout class locator (or add a stable `aria-label` / test id on the tier row) and keep title + subtitle filters.
- **Decision**: FIXED

### F4 — `startSession` accepts an empty pool

- **Severity**: 👁️ OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: src/components/hooks/usePracticeSession.ts:35
- **Detail**: Empty-pool guard lives only in `PracticeApp.startSet`. The hook can still activate an empty queue if called directly. Not a current bug given the call site.
- **Fix**: Early-return in `startSession` when `problemsForSet.length === 0`.
- **Decision**: FIXED

### F5 — Practice set ids duplicated in Playwright seed script

- **Severity**: 👁️ OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Pattern Consistency
- **Location**: tests/scripts/seed-playwright-database.mjs; tests/fixtures/constants.ts
- **Detail**: Same three UUIDs are hardcoded in the `.mjs` seed script (cannot import TS fixtures). Fine for three tiers; drift risk if a fourth set is added.
- **Fix**: Add a “keep in sync with tests/fixtures/constants.ts” comment, or share via JSON both sides can load.
- **Decision**: FIXED
