<!-- IMPL-REVIEW-REPORT -->
# Implementation Review: Practice Session Domain Test Rollout

- **Plan**: context/changes/testing-practice-session-domain/plan.md
- **Scope**: Phase 1 of 3
- **Date**: 2026-07-12
- **Verdict**: NEEDS ATTENTION → triaged
- **Findings**: 0 critical, 3 warnings, 2 observations

## Verdicts

| Dimension | Verdict |
|-----------|---------|
| Plan Adherence | PASS |
| Scope Discipline | PASS (F1 skipped — intentional) |
| Safety & Quality | PASS (F2, F3 fixed; F5 deferred) |
| Architecture | PASS |
| Pattern Consistency | PASS (F4 fixed) |
| Success Criteria | PASS |

## Findings

### F1 — Phase 1 commit includes repo bootstrap files

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Scope Discipline
- **Location**: commit d7a7a2c
- **Detail**: Phase 1 commit bundled 93 files including CI, AGENTS.md, context foundation docs, and UI scaffold — far beyond the 10 practice-domain files in the plan. User explicitly requested this during commit ritual.
- **Fix**: No action required if intentional. For future phases, keep commits scoped to phase touched files only.
- **Decision**: SKIPPED — intentional bundle per user request

### F2 — Permissive parseInt answer parsing preserved in extraction

- **Severity**: ⚠️ WARNING
- **Impact**: 🔎 MEDIUM — real tradeoff; pause to reason through it
- **Dimension**: Safety & Quality
- **Location**: src/lib/practice/scoring.ts:10-14
- **Detail**: `isAnswerCorrect` uses `Number.parseInt` with only `!Number.isNaN` check, so `"12abc"` parses as 12 and `"5.7"` as 5. Pre-existing behavior from inline hook logic; now the tested contract in `scoring.ts`. Diverges from strict numeric input hint in AnswerInput (`pattern="[0-9]*"`).
- **Fix A ⭐ Recommended**: Tighten to strict integer parsing (`/^\d+$/` after trim) and add edge-case tests
- **Decision**: FIXED via Fix A — `parseAnswerInteger` with `/^\d+$/` strict parsing

### F3 — No submit lock on correct-answer path

- **Severity**: ⚠️ WARNING
- **Impact**: 🔎 MEDIUM — real tradeoff; pause to reason through it
- **Dimension**: Safety & Quality
- **Location**: src/components/hooks/usePracticeSession.ts:67-78
- **Detail**: Wrong answers set `feedback` which blocks re-submit; correct answers advance immediately without a guard. Rapid Enter/Check clicks before re-render could increment score/streak multiple times for one problem.
- **Fix**: Add transient submit guard (`isSubmittingRef`) before calling `applyAnswer`.
- **Decision**: FIXED — `isSubmittingRef` guard with `queueMicrotask` reset on correct path

### F4 — Scoring tests omit parseInt edge cases

- **Severity**: 👁 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Pattern Consistency
- **Location**: src/lib/practice/scoring.test.ts
- **Detail**: Sibling `child-auth.test.ts` exercises malformed inputs thoroughly; scoring tests cover `""`, `"abc"`, and trimmed valid input only. No tests for `"12abc"` or `"5.7"`.
- **Fix**: Add edge-case tests when F2 parsing decision is made.
- **Decision**: FIXED — added tests for `"12abc"` and `"5.7"`

### F5 — Reward overlay persists if streak drops during celebration

- **Severity**: 👁 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: src/components/practice/PracticeApp.tsx:151-160
- **Detail**: `shouldClearRewardPending` clears ref but not `showReward` when wrong answer submitted during reward animation. Plan explicitly defers this (document current behavior only).
- **Fix**: Track in deferrals.md (Phase 2/3 scope).
- **Decision**: FIXED — documented in `deferrals.md`
