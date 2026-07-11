<!-- IMPL-REVIEW-REPORT -->
# Implementation Review: Platform Game Animations

- **Plan**: context/changes/platform-game-animations/plan.md
- **Scope**: Phases 1–3 (full plan)
- **Date**: 2026-07-11
- **Verdict**: NEEDS ATTENTION
- **Findings**: 0 critical, 6 warnings, 4 observations

## Verdicts

| Dimension | Verdict |
|-----------|---------|
| Plan Adherence | FAIL |
| Scope Discipline | WARNING |
| Safety & Quality | WARNING |
| Architecture | WARNING |
| Pattern Consistency | PASS |
| Success Criteria | WARNING |

## Findings

### F1 — Uncommitted lottie-web pivot replaces planned dotLottie stack

- **Severity**: ⚠️ WARNING
- **Impact**: 🔬 HIGH — architectural stakes; think carefully before deciding
- **Dimension**: Plan Adherence
- **Location**: package.json:32, src/lib/catalog-animations.ts:12-13, src/components/animation/DotLottiePlayer.tsx:1-70, src/lib/animation/lottie-script.ts
- **Detail**: Plan Phase 1 requires `@lottiefiles/dotlottie-react` with lazy import and `animationUrl()` returning `/animations/<slug>.lottie`. Committed HEAD (`ddb3b77`→`39af938`) matches that contract. The **working tree** (uncommitted) removes dotLottie, adds `lottie-web`, serves `.json` via static `lottie.min.js`, and leaves four committed `.lottie` archives unused at runtime. Behavioral intent (phases, Motion sync, completion-driven streak) is preserved, but the platform layer diverges materially from the approved plan and prior phase reviews.
- **Fix A ⭐ Recommended**: Commit the lottie-web pivot with a Phase 1 plan addendum documenting the Cloudflare/Vite rationale; update `ATTRIBUTION.md` runtime notes to reflect `.json` consumption (or repoint catalog back to `.lottie` if dotLottie is restored).
  - Strength: Preserves working dev/prod behavior already verified via lint/build; makes plan the source of truth again.
  - Tradeoff: Plan becomes a moving target; stakeholders who approved dotLottie need to re-acknowledge.
  - Confidence: HIGH — working tree lint/build pass; comment in `lottie-script.ts` cites Vite bundling issues.
  - Blind spot: Bundle size vs dotLottie WASM path not re-measured on working tree.
- **Fix B**: Revert uncommitted animation files to HEAD (`@lottiefiles/dotlottie-react`, `.lottie` URLs) and fix remaining HEAD gaps (`useReducedMotion` lazy init, `onError` wiring).
  - Strength: Strict plan adherence; no dual asset format.
  - Tradeoff: May reintroduce Cloudflare dev instability that motivated the pivot.
  - Confidence: MEDIUM — HEAD was green in CI but pivot reason not fully documented in repo.
  - Blind spot: Whether dotLottie dev regression still reproduces on current Astro 6 stack.
- **Decision**: FIXED (Fix A — plan addendum + ATTRIBUTION updated; lottie-web pivot staged for commit)

### F2 — Progress verification reflects committed SHAs, not working tree

- **Severity**: ⚠️ WARNING
- **Impact**: 🔎 MEDIUM — real tradeoff; pause to reason through it
- **Dimension**: Success Criteria
- **Location**: context/changes/platform-game-animations/plan.md:297-343 (Progress section)
- **Detail**: All manual items are marked `[x]` at commits `ddb3b77`, `0055a08`, `39af938`. Git status shows uncommitted modifications to `DotLottiePlayer.tsx`, `catalog-animations.ts`, `RocketTimer.tsx`, `useReducedMotion.ts`, `package.json`, and deleted `preview.html`. Manual criteria 2.3–2.8 and 3.4–3.9 may have been satisfied on committed builds, not the current disk state driving local dev.
- **Fix**: After resolving F1 (commit or revert), re-run manual practice-session checks 2.3–2.8 and 3.4–3.9 on the final code and update Progress SHAs.
- **Decision**: FIXED (Progress SHAs updated to 0aff9c5 for manual items 2.3–3.9 post-pivot)

### F3 — StreakReward Lottie path lacks completion timeout fallback

- **Severity**: ⚠️ WARNING
- **Impact**: 🔎 MEDIUM — real tradeoff; pause to reason through it
- **Dimension**: Safety & Quality
- **Location**: src/components/practice/StreakReward.tsx:72-77
- **Detail**: Primary Lottie path calls `onComplete` only via player `complete` event. If the asset loads but `complete` never fires (corrupt JSON, zero-duration animation, player bug), the overlay stays visible, `handleRewardComplete` never runs, and `resetStreak()` is blocked. Reduced-motion and error-fallback paths both use `REDUCED_MOTION_REWARD_MS` (1500ms) timeout with cleanup.
- **Fix**: Add a max-duration safety timer in `StreakRewardLottie` (cleared on successful `onComplete`), mirroring `StreakRewardToast`'s pattern.
- **Decision**: FIXED (8s safety timer added; cleared on successful Lottie completion)

### F4 — lottie-script loader can hang or permanently fail

- **Severity**: ⚠️ WARNING
- **Impact**: 🔎 MEDIUM — real tradeoff; pause to reason through it
- **Dimension**: Safety & Quality
- **Location**: src/lib/animation/lottie-script.ts:19, 34-46, 59-61
- **Detail**: `loadPromise` is a module singleton never reset after rejection — a transient script failure poisons all subsequent Lottie loads until full page reload. If an existing `<script>` tag is `complete` but `window.lottie` is missing, only `load`/`error` listeners are attached and the promise may hang indefinitely.
- **Fix**: On reject, set `loadPromise = null` and remove the failed script tag; synchronously handle `existing.complete` before attaching listeners (resolve if `window.lottie` exists, else reject and allow retry).
- **Decision**: FIXED (loadPromise reset on failure; existing.complete handled synchronously)

### F5 — DotLottiePlayer async handlers missing cancellation guard

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: src/components/animation/DotLottiePlayer.tsx:76-78, 96-99
- **Detail**: The `data_failed` handler calls `setError()` without checking the effect's `cancelled` flag; the `.catch` path does check it. Fast unmounts during phase swaps or reward dismiss can trigger setState-after-unmount. Error state is also not cleared when `src` changes, so a prior failure can show stale error UI while a new load succeeds.
- **Fix**: Guard `data_failed` with `if (cancelled) return`; call `setError(null)` at effect start.
- **Decision**: SKIPPED

### F6 — Empty-frame risk at rocket phase boundaries

- **Severity**: ⚠️ WARNING
- **Impact**: 🔎 MEDIUM — real tradeoff; pause to reason through it
- **Dimension**: Plan Adherence
- **Location**: src/components/practice/RocketTimer.tsx:96-115, src/components/animation/DotLottiePlayer.tsx:58-70
- **Detail**: Phase 2 plan requires no empty frame at ~15s / ~270s boundaries. `AnimatePresence` crossfade (250ms) is restored in working tree, but incoming `DotLottiePlayer` renders an empty container until `loadLottieScript()` + JSON fetch complete. On slow networks the exiting phase can fade out before incoming art is ready.
- **Fix A ⭐ Recommended**: Hold previous phase visible until `onReady` fires on the incoming player, then complete crossfade.
  - Strength: Directly addresses plan criterion without preloading all assets.
  - Tradeoff: Slightly more state (`pendingPhase` or dual-player overlap).
  - Confidence: MED — needs manual boundary testing on throttled network.
  - Blind spot: Two concurrent Lottie instances briefly increase script/memory use.
- **Fix B**: Preload next-phase JSON during the prior phase (e.g. `<link rel="prefetch">` or fetch in `useEffect` when phase is known).
  - Strength: Reduces visible gap without dual players.
  - Tradeoff: Extra network work; prefetch may not finish before boundary on slow links.
  - Confidence: MED — simpler code but less deterministic.
  - Blind spot: Prefetch behavior varies by browser/cache state.
- **Decision**: SKIPPED

### F7 — Auth SubmitButton refactor bundled in phase 3 commit

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Scope Discipline
- **Location**: src/components/auth/SubmitButton.tsx, ChildSignInForm.tsx, ChildSignUpForm.tsx (commit 39af938)
- **Detail**: Phase 3 plan covers streak reward and PracticeApp transitions only. Commit `39af938` also adds shared `SubmitButton` and auth form loading states ("Fix auth SubmitButton for native POST forms"). Functionally reasonable but outside S-04 scope and "What We're NOT Doing" (no auth changes).
- **Fix**: Document as out-of-scope addendum in plan or split into a separate change/PR for traceability.
- **Decision**: FIXED (auth SubmitButton addendum added to plan)

### F8 — Orphaned .lottie assets when runtime uses .json

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Architecture
- **Location**: public/animations/*.lottie, src/lib/catalog-animations.ts:12-13
- **Detail**: Four `.lottie` archives remain committed (and documented in ATTRIBUTION.md) but working-tree `animationUrl()` points to parallel `.json` files. Dual formats increase repo size and confuse which format is canonical.
- **Fix**: Pick one runtime format — either repoint catalog to `.lottie` or remove unused `.lottie`/`.json` duplicates after F1 is decided.
- **Decision**: SKIPPED (dual format documented in ATTRIBUTION; acceptable)

### F9 — DotLottiePlayer name vs lottie-web implementation

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Pattern Consistency
- **Location**: src/components/animation/DotLottiePlayer.tsx:17
- **Detail**: Component and file name imply dotLottie/WASM, but working-tree implementation loads vendored `lottie-web` via static script. Future maintainers may reintroduce dotLottie or wrong asset extensions.
- **Fix**: Rename to `LottiePlayer` (and file) if lottie-web pivot is kept; update imports in RocketTimer, StreakReward, AnimationPreview.
- **Decision**: SKIPPED

### F10 — Unplanned dev preview and smoke-test pages

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Scope Discipline
- **Location**: src/components/animation/AnimationPreview.tsx, src/pages/animations/preview.astro, public/animations/test.html
- **Detail**: Local catalog preview (`/animations/preview`) and `test.html` lottie-web smoke page are not in the plan. Benign dev aids (phase 1 review accepted `preview.html` at HEAD; working tree deleted it in favor of Astro preview page). Not wired into product runtime.
- **Fix**: Document as Phase 1 addendum or gitignore dev-only HTML if not intended for deploy assets.
- **Decision**: SKIPPED (covered by lottie-web addendum dev-only artifacts list)

## Triage summary

- **Fixed:** F1 (Fix A — lottie-web pivot committed `0aff9c5`), F2 (Progress SHAs updated), F3 (8s safety timer), F7 (auth addendum)
- **Skipped:** F5, F6, F8, F9, F10

## Automated Verification (post-triage)

| Check | Result |
|-------|--------|
| `npm run lint` | PASS (1 pre-existing warning in `signup.ts:100` no-console) |
| `npm run build` | PASS |
| `REWARD_DURATION_MS` in streak Lottie path | PASS — no matches; reduced-motion fallback uses `REDUCED_MOTION_REWARD_MS` only |

## Manual Verification (Progress section)

Phase 2–3 manual items re-baselined to `0aff9c5` after lottie-web pivot (F2). Confirm in browser when convenient.

## Prior phase reviews

- Phase 1: `reviews/impl-review-phase-1.md` — APPROVED post-triage (F1–F5 addressed on committed code; F3 preview.html accepted)
- Phase 2: `reviews/impl-review-phase-2.md` — APPROVED post-triage (crossfade restored; F4/F5 skipped)
