<!-- IMPL-REVIEW-REPORT -->
# Implementation Review: Platform Game Animations

- **Plan**: context/changes/platform-game-animations/plan.md
- **Scope**: Phase 2 of 3
- **Date**: 2026-07-11
- **Verdict**: APPROVED (post-triage)
- **Findings**: 0 critical, 3 warnings, 2 observations

## Verdicts

| Dimension | Verdict |
|-----------|---------|
| Plan Adherence | WARNING |
| Scope Discipline | WARNING |
| Safety & Quality | PASS |
| Architecture | PASS |
| Pattern Consistency | PASS |
| Success Criteria | PASS |

## Findings

### F1 — Phase crossfade removed in working tree

- **Severity**: ⚠️ WARNING
- **Impact**: 🔎 MEDIUM — real tradeoff; pause to reason through it
- **Dimension**: Plan Adherence
- **Location**: src/components/practice/RocketTimer.tsx:95-104
- **Detail**: Phase 2 plan requires a ~200–300ms Motion opacity crossfade at launch→fly and fly→land boundaries. Commit `0055a08` implemented this with `AnimatePresence` and `PHASE_CROSSFADE_DURATION = 0.25`. The current working tree removed that wrapper and remounts `DotLottiePlayer` via `key={phase}` only, with no opacity transition — a regression from the committed phase-2 work and a plan miss in the live code.
- **Fix**: Restore `AnimatePresence` + `motion.div` opacity enter/exit (250ms) around `DotLottiePlayer` as in commit `0055a08`; keep `key={phase}` on the inner player for asset swap.
  - Strength: Matches plan contract and prior verified commit; overlaps old/new frames during async Lottie load.
  - Tradeoff: Slightly more DOM nodes during transition; acceptable for three phase swaps per session.
  - Confidence: HIGH — identical pattern was in `0055a08` and passed manual 2.3–2.5 checks.
  - Blind spot: None significant.
- **Decision**: FIXED

### F2 — Empty-frame risk at phase boundaries without crossfade

- **Severity**: ⚠️ WARNING
- **Impact**: 🔎 MEDIUM — real tradeoff; pause to reason through it
- **Dimension**: Safety & Quality
- **Location**: src/components/practice/RocketTimer.tsx:95-104, src/components/animation/DotLottiePlayer.tsx:58-70
- **Detail**: `DotLottiePlayer` renders an empty container until `loadLottieScript()` + JSON fetch complete. Hard remount on `key={phase}` with no overlap leaves the rocket slot blank during load — plan criterion "must not flash empty frame" at 15s / 270s boundaries.
- **Fix A ⭐ Recommended**: Restore crossfade (F1 fix) so exiting phase stays visible while incoming loads.
  - Strength: Addresses both visual jarring and empty-frame gap without new state.
  - Tradeoff: Exit animation may outlast load on fast networks (benign overlap).
  - Confidence: HIGH — was the committed phase-2 approach.
  - Blind spot: Very slow networks may still show gap after exit completes.
- **Fix B**: Hold previous phase visible until `onReady` fires on the next player, then crossfade.
  - Strength: Guarantees no gap even on slow loads.
  - Tradeoff: More state (`pendingPhase`, dual players); more complex than F1 alone.
  - Confidence: MED — not yet implemented; needs manual boundary testing.
  - Blind spot: Two concurrent Lottie instances briefly doubles WASM/script work.
- **Decision**: FIXED (Fix A — resolved by F1 crossfade restore)

### F3 — Uncommitted drift from phase 2 commit without plan update

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Success Criteria
- **Location**: src/components/practice/RocketTimer.tsx (vs 0055a08)
- **Detail**: Progress marks manual checks 2.3–2.8 complete at `0055a08`, but the working tree differs: crossfade removed, rocket enlarged (`size-12`→`size-20`), `rocketLeft` offset changed (`3rem`→`5rem`), `AnimatedRocketTimer` split + `useSvgFallback` added. Manual verification may reflect the committed build, not current disk state.
- **Fix**: Either recommit working-tree changes after restoring crossfade and re-run manual 2.3–2.8, or revert uncommitted edits to match `0055a08`.
- **Decision**: FIXED (crossfade restored; lint/build re-verified; manual 2.3–2.8 re-run recommended before Phase 3)

### F4 — Unplanned Lottie error SVG fallback and sizing drift

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Scope Discipline
- **Location**: src/components/practice/RocketTimer.tsx:59, 62, 68, 92-104
- **Detail**: `useSvgFallback` + `onError` handler, `size-20` animated rocket vs `size-12` reduced-motion fallback, and `overflow-visible` are not in Phase 2 plan. Additive reliability is reasonable but creates visual inconsistency between motion paths.
- **Fix**: Document as Phase 2 addendum if keeping; align animated/fallback sizes and `rocketLeft` offsets for visual parity.
- **Decision**: SKIPPED

### F5 — Zero-duration progress edge case

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: src/components/practice/RocketTimer.tsx:61, 24
- **Detail**: `progress = elapsedSeconds / durationSeconds` has no guard when `durationSeconds <= 0` (unlike `getRocketPhase` which returns `"launch"`). Would produce `NaN`/`Infinity` width if called with invalid duration. Unlikely in production (`useSessionTimer` uses fixed session duration).
- **Fix**: Guard with `durationSeconds <= 0 ? 0 : Math.min(1, elapsedSeconds / durationSeconds)` in both fallback and animated paths.
- **Decision**: SKIPPED

## Automated Verification (re-run 2026-07-11)

| Check | Result |
|-------|--------|
| `npm run lint` | PASS (1 pre-existing warning in `signup.ts`, unrelated) |
| `npm run build` | PASS |

## Manual Verification (Progress section)

All Phase 2 manual items marked `[x]` at `0055a08`. Working-tree regression on crossfade (F1/F3) means re-verification recommended before Phase 3.
