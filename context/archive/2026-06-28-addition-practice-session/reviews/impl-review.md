<!-- IMPL-REVIEW-REPORT -->
# Implementation Review: Addition Practice Session

- **Plan**: context/changes/addition-practice-session/plan.md
- **Scope**: Full plan (Phases 1–3)
- **Date**: 2026-06-28
- **Verdict**: NEEDS ATTENTION
- **Findings**: 0 critical, 3 warnings, 4 observations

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

### F1 — Problems loaded for one set, any set can be started

- **Severity**: ⚠️ WARNING
- **Impact**: 🔎 MEDIUM — real tradeoff; pause to reason through it
- **Dimension**: Safety & Quality
- **Location**: src/pages/practice.astro:39–45, src/components/practice/PracticeApp.tsx:197–210
- **Detail**: SSR fetches problems only for `addition-up-to-10`, but the picker Start button works for any `practiceSets` row. Starting a different set would persist the correct `practice_set_id` while serving wrong operands.
- **Fix**: Filter picker to the seeded slug only, or load problems per set (map keyed by `practice_set_id`) before MVP adds more sets.
- **Decision**: FIXED — picker limited to seeded set with loaded problems; Start disabled when problems empty

### F2 — Empty problem queue traps session UI

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: src/components/practice/PracticeSession.tsx:27–28
- **Detail**: If `problems` is empty (seed missing or load failure), session phase shows "Loading problems…" until the timer expires — indistinguishable from a real load.
- **Fix**: Disable Start when `problems.length === 0` and show an explicit empty-state message on the picker.
- **Decision**: FIXED

### F3 — Failed persist shows success summary silently

- **Severity**: ⚠️ WARNING
- **Impact**: 🔎 MEDIUM — real tradeoff; pause to reason through it
- **Dimension**: Safety & Quality
- **Location**: src/components/practice/PracticeApp.tsx:61–73
- **Detail**: On non-OK or network error from `/api/practice/complete`, the app still builds a local `completedSession` and shows a normal summary with no indication the session was not saved.
- **Fix A ⭐ Recommended**: Add `saveFailed` state; show a gentle retry banner on `SessionSummary` when persist fails.
  - Strength: Preserves summary UX while surfacing data-loss risk.
  - Tradeoff: Small UI addition beyond original plan.
  - Confidence: HIGH — matches FR-008 intent.
  - Blind spot: None significant.
- **Fix B**: Block summary transition on failed POST; show inline error and retry button in session phase.
  - Strength: Stricter data honesty.
  - Tradeoff: Child may be stuck at timer expiry without a clear path forward if retry keeps failing.
  - Confidence: MEDIUM — depends on desired child UX on errors.
  - Blind spot: Haven't tested offline/network-flaky scenarios.
- **Decision**: FIXED via Fix A — saveFailed banner with retry on SessionSummary

### F4 — `onSessionEnd` relocated to PracticeApp

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Plan Adherence
- **Location**: src/components/practice/PracticeSession.tsx
- **Detail**: Plan specified `onSessionEnd` prop on `PracticeSession`; implementation handles session end entirely in `PracticeApp` via timer expiry. Behavior matches intent.
- **Fix**: No action required — acceptable refactor.
- **Decision**: SKIPPED

### F5 — Unused `lastSession` SSR query

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Pattern Consistency
- **Location**: src/pages/practice.astro:48–55, src/components/practice/PracticeApp.tsx:30
- **Detail**: Latest session is queried server-side and passed as `lastSession`, but `PracticeApp` never renders it. Extra DB round-trip on every `/practice` load.
- **Fix**: Remove query/prop until picker "last score" UI is implemented, or surface it on the picker.
- **Decision**: FIXED — removed lastSession query and prop

### F6 — Client-reported score trusted (MVP tradeoff)

- **Severity**: 💡 OBSERVATION
- **Impact**: 🔬 HIGH — architectural stakes; think carefully before deciding
- **Dimension**: Safety & Quality
- **Location**: src/pages/api/practice/complete.ts:54–62
- **Detail**: `score` and `duration_seconds` are accepted from the client with no server verification. Plan explicitly designs client-side session completion.
- **Fix**: Accept for MVP; revisit when parent dashboards or leaderboards depend on session history.
- **Decision**: SKIPPED — accepted MVP tradeoff

### F7 — Dual timer clocks may drift slightly

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Architecture
- **Location**: src/components/practice/RocketTimer.tsx, src/components/hooks/useSessionTimer.ts
- **Detail**: `RocketTimer` uses RAF for visuals; `useSessionTimer` polls every 100ms for elapsed/expire. Saved duration may be up to ~100ms behind visual expiry.
- **Fix**: Derive rocket progress from `useSessionTimer.elapsedSeconds` for a single clock source.
- **Decision**: FIXED — RocketTimer is visual-only; expiry driven by useSessionTimer
