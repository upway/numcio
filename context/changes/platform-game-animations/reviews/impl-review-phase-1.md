<!-- IMPL-REVIEW-REPORT -->
# Implementation Review: Platform Game Animations

- **Plan**: context/changes/platform-game-animations/plan.md
- **Scope**: Phase 1 of 3
- **Date**: 2026-07-11
- **Verdict**: APPROVED (post-triage)
- **Findings**: 0 critical, 3 warnings, 2 observations

## Verdicts

| Dimension | Verdict |
|-----------|---------|
| Plan Adherence | PASS |
| Scope Discipline | WARNING |
| Safety & Quality | PASS |
| Architecture | PASS |
| Pattern Consistency | PASS |
| Success Criteria | PASS |

## Findings

### F1 — DotLottie `complete` listener never removed

- **Severity**: ⚠️ WARNING
- **Impact**: 🔎 MEDIUM — real tradeoff; pause to reason through it
- **Dimension**: Safety & Quality
- **Location**: src/components/animation/DotLottiePlayer.tsx:63-73
- **Detail**: `complete` is registered in `dotLottieRefCallback` without `removeEventListener`. Phase 2 phase swaps and Phase 3 streak dismiss can re-run the callback and stack handlers, calling `onComplete` multiple times. Repo hooks and `StreakReward` consistently clean up subscriptions.
- **Fix**: Store the dotLottie instance in a ref; register `complete` in a `useEffect` with cleanup that calls `removeEventListener`.
- **Decision**: FIXED

### F2 — Reduced-motion users may still trigger dotLottie chunk load on first mount

- **Severity**: ⚠️ WARNING
- **Impact**: 🔎 MEDIUM — real tradeoff; pause to reason through it
- **Dimension**: Safety & Quality
- **Location**: src/components/hooks/useReducedMotion.ts:6, src/components/animation/DotLottiePlayer.tsx:35-51
- **Detail**: `useReducedMotion` defaults to `false` until `useEffect` runs. On first client render, `DotLottiePlayer`'s import effect can start loading `@lottiefiles/dotlottie-react` before the media query is read — conflicting with Phase 2 manual criterion 2.7 (no Lottie load when reduced motion is on).
- **Fix**: Lazy-init state with `useState(() => typeof window !== "undefined" && window.matchMedia(QUERY).matches)` so the first client render reflects OS preference before any import effect runs.
- **Decision**: FIXED

### F3 — Unplanned `preview.html` dev preview page

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Scope Discipline
- **Location**: public/animations/preview.html
- **Detail**: Local preview page added during manual verification; not listed in Phase 1 plan. Benign dev aid, referenced from ATTRIBUTION.md, not wired into app runtime.
- **Fix**: Document as Phase 1 addendum in plan (or keep as-is and note in commit message body).
- **Decision**: ACCEPTED — intentional manual-verification aid

### F4 — Dynamic import has no error handling

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: src/components/animation/DotLottiePlayer.tsx:42-46
- **Detail**: Failed `import("@lottiefiles/dotlottie-react")` leaves `Player` permanently null with no signal.
- **Fix**: Add `.catch()` and optional dev-only warning or `onError` prop.
- **Decision**: FIXED — `.catch()` added

### F5 — Unpinned CDN in preview.html

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Pattern Consistency
- **Location**: public/animations/preview.html:9
- **Detail**: `@lottiefiles/dotlottie-wc@latest` from unpkg can change without repo changes. Dev-only surface.
- **Fix**: Pin version aligned with `@lottiefiles/dotlottie-react` in package.json.
- **Decision**: FIXED — pinned to 0.19.9

## Triage summary

- **Fixed:** F1, F2, F4, F5
- **Accepted:** F3

## Automated verification (re-run)

- `npm run lint` — PASS (1 pre-existing warning in signup.ts)
- `npm run build` — PASS

## Manual verification

- Progress items 1.6 and 1.7 marked complete with user confirmation.
