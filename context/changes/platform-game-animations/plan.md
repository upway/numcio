# Platform Game Animations Implementation Plan

## Overview

Upgrade S-02's placeholder rocket timer and CSS streak reward into a two-layer animation platform: **dotLottie** for illustrated rocket phases and streak celebration, **Motion** for timer sync and practice phase transitions. Preserve all existing behavioral contracts — `useSessionTimer` remains the single clock, streak reward stays non-blocking, and guest/child sessions share the same components.

## Current State Analysis

S-02 shipped minimal motion:

| Surface | Current | Gap |
|---------|---------|-----|
| `RocketTimer.tsx` | Static SVG on inline `left`; gradient bar width via style | No launch/fly/land phases; no smooth motion |
| `StreakReward.tsx` | `tw-animate-css` toast + fixed 1500ms `setTimeout` | No illustrated celebration; duration not tied to asset |
| `PracticeApp.tsx` | Hard phase switch (`picker` → `session` → `summary`) | No enter/exit transitions |
| Assets | `catalog-assets.ts` slug → `/catalog/...` SVG | No animation catalog or `.lottie` files |
| Dependencies | `tw-animate-css` only | No `motion` or `@lottiefiles/dotlottie-react` |

Timer authority lives in `useSessionTimer` (100ms poll, `elapsedSeconds`). Animation components must stay presentational — no second clock (lesson from S-02 impl review).

## Desired End State

A child (or guest) running a timed addition session sees:

1. **Rocket timer** — distinct launch (~15s), sustained flight (~255s), and landing (~30s) phases with illustrated Lottie art; progress bar and rocket position smoothly track elapsed time via Motion.
2. **Streak reward** — Lottie celebration at 3-in-a-row, dismissed via player completion (not a fixed timeout); practice input remains usable underneath.
3. **Phase transitions** — picker, active session, and summary screens cross-fade/slide via `AnimatePresence`.
4. **Shared platform** — `catalog-animations.ts`, `DotLottiePlayer`, and `motion-presets.ts` reusable for future slices.
5. **Accessibility** — `prefers-reduced-motion: reduce` falls back to S-02 CSS/SVG visuals with instant Motion transitions.

### Key Discoveries:

- `src/components/practice/RocketTimer.tsx:8-38` — upgrade target; receives `durationSeconds` + `elapsedSeconds` only
- `src/components/practice/StreakReward.tsx:4-49` — upgrade target; `visible` + `onComplete` contract must be preserved
- `src/components/practice/PracticeApp.tsx:146-218` — timer wiring, streak trigger, phase layout
- `src/components/hooks/useSessionTimer.ts:3-49` — authoritative session clock; do not duplicate
- `src/lib/catalog-assets.ts:1-14` — slug → URL pattern to mirror for animations
- Research confirms dotLottie requires client-only load (lazy import); Motion is SSR-safe in `client:load` islands

## What We're NOT Doing

- AnswerInput / ProblemCard micro-interactions (`whileTap`, stagger) — deferred to a follow-up polish slice
- Avatar reaction animations — future slice when avatar progression unlocks
- Custom designer assets or paid Lottie marketplace subscriptions
- Rive, GSAP, or Three.js evaluation
- Changes to session scoring, persistence, or timer duration constants
- New API routes or database migrations

## Implementation Approach

Three incremental phases: (1) install libraries and shared infrastructure including curated free assets, (2) rocket timer with phase enum + dual-layer motion, (3) streak reward + PracticeApp transitions. Each phase ends with lint/build verification and manual practice-session smoke test before proceeding.

Libraries complement rather than compete:

| Concern | dotLottie | Motion |
|---------|-----------|--------|
| Rocket illustrated phases | Primary | Progress bar + X sync |
| Streak celebration | Primary | Overlay entrance/exit |
| Phase screen transitions | — | `AnimatePresence` |
| Reduced motion fallback | Skip (CSS/SVG) | `duration: 0` |

## Phase 1: Animation Platform Foundation

### Overview

Install dependencies, curate and commit free Lottie assets, and establish the shared animation catalog, client-only player wrapper, motion presets, and reduced-motion hook.

### Changes Required:

#### 1. Dependencies

**File**: `package.json`

**Intent**: Add the two animation libraries chosen in animation-lib-review research.

**Contract**: New runtime dependencies `@lottiefiles/dotlottie-react` and `motion`. No other animation libraries.

#### 2. Animation catalog

**File**: `src/lib/catalog-animations.ts` (new)

**Intent**: Central slug → public URL registry mirroring `catalog-assets.ts`, so components never hardcode `/animations/` paths.

**Contract**: Export typed slugs and `animationUrl(slug)` returning `/animations/<slug>.lottie`. Initial slugs: `rocket-launch`, `rocket-fly`, `rocket-land`, `streak-celebration`.

#### 3. Rocket phase constants

**File**: `src/lib/practice/rocket-phases.ts` (new)

**Intent**: Derive launch / fly / land from `elapsedSeconds` and `durationSeconds` using the agreed ~5% / ~85% / ~10% split (15s / 255s / 30s for the default 300s session).

**Contract**: Export `RocketPhase` type (`"launch" | "fly" | "land"`), ratio constants, and `getRocketPhase(elapsedSeconds, durationSeconds): RocketPhase`. Boundaries: launch `[0, launchEnd)`, fly `[launchEnd, landStart)`, land `[landStart, durationSeconds]`.

#### 4. Client-only Lottie player

**File**: `src/components/animation/DotLottiePlayer.tsx` (new)

**Intent**: Lazy-import `@lottiefiles/dotlottie-react` inside `useEffect` so SSR/workerd never touches Canvas/WASM. Show nothing or a minimal placeholder until the module loads.

**Contract**: Props: `src: string`, `loop?: boolean`, `autoplay?: boolean`, `className?: string`, `onComplete?: () => void`. Uses `dotLottieRefCallback` to detect playback completion when `loop={false}`. Returns `null` when `useReducedMotion()` is true (parent handles fallback).

#### 5. Motion presets

**File**: `src/components/animation/motion-presets.ts` (new)

**Intent**: Shared variants and transition configs for practice UI — phase cross-fades, streak overlay entrance, instant transitions when reduced motion is active.

**Contract**: Export named variants (e.g. `fadeSlideIn`, `fadeSlideOut`, `rewardPopIn`) and a helper `motionTransition(reducedMotion: boolean)` returning `{ duration: 0 }` or default spring/tween.

#### 6. Reduced motion hook

**File**: `src/components/hooks/useReducedMotion.ts` (new)

**Intent**: Subscribe to `prefers-reduced-motion: reduce` media query with SSR-safe default (`false` until mounted).

**Contract**: Export `useReducedMotion(): boolean`. Updates on media query change.

#### 7. Lottie assets + attribution

**Files**: `public/animations/*.lottie` (4 files), `public/animations/ATTRIBUTION.md` (new)

**Intent**: Ship curated free assets matching numcio's cosmic/kid palette before integration work merges. Document source URL, license (MIT or Lottie Simple License preferred), and any attribution requirement per animation-lib-review licensing guidance.

**Contract**: Files named to match catalog slugs. ATTRIBUTION.md lists each file, source, license. Avoid assets requiring visible third-party links in the product UI.

#### 8. Vite SSR guardrail (conditional)

**File**: `astro.config.mjs`

**Intent**: Only if `npm run dev` regresses after install (mid-request re-bundle / worker reload), add `@lottiefiles/dotlottie-react` to `vite.ssr.optimizeDeps.include` following the existing `bcryptjs` precedent.

**Contract**: Change applied only when dev instability is observed; not a default edit.

### Success Criteria:

#### Automated Verification:

- Dependencies install cleanly: `npm install`
- Lint passes: `npm run lint`
- Production build succeeds: `npm run build`
- All four `.lottie` files exist under `public/animations/`
- `catalog-animations.ts` and `rocket-phases.ts` export without TypeScript errors (verified via build)

#### Manual Verification:

- ATTRIBUTION.md accurately records each asset's source and license
- Selected assets visually match cosmic/kid aesthetic (rocket + celebration, not generic corporate loaders)

**Implementation Note**: After completing this phase and all automated verification passes, pause here for manual confirmation from the human that the manual testing was successful before proceeding to the next phase.

---

## Phase 2: Rocket Timer Upgrade

### Overview

Replace the static SVG rocket with phase-aware Lottie art and Motion-synced progress bar / rocket position, preserving the presentational props contract and CSS fallback for reduced motion.

### Changes Required:

#### 1. Rocket timer component

**File**: `src/components/practice/RocketTimer.tsx`

**Intent**: Render distinct launch, fly, and land illustrated animations based on `getRocketPhase`, while Motion animates bar width and rocket horizontal position from `elapsedSeconds / durationSeconds`. When reduced motion is active, retain the current S-02 SVG + inline style behavior.

**Contract**: Props unchanged: `{ durationSeconds: number; elapsedSeconds: number }`. Uses `animationUrl()` for phase-specific Lottie `src`. Switches Lottie asset when phase changes (launch → fly → land). Motion drives `width` on progress fill and `x`/`left` on rocket container synced to progress. `aria-hidden` on decorative elements preserved. No internal timer logic.

#### 2. Phase transition smoothing

**File**: `src/components/practice/RocketTimer.tsx` (same)

**Intent**: Avoid jarring asset swaps at phase boundaries — when phase changes, cross-fade or swap Lottie with Motion opacity transition (~200–300ms) unless reduced motion.

**Contract**: Phase boundary at 15s and 270s (for 300s duration) must not flash empty frame. Fly phase Lottie may loop; launch plays once then hand off to fly; land triggers entering final 10%.

### Success Criteria:

#### Automated Verification:

- Lint passes: `npm run lint`
- Build succeeds: `npm run build`

#### Manual Verification:

- Start a practice session: rocket shows launch animation in first ~15s
- Mid-session (~2–4 min): rocket in fly phase, smoothly tracking progress bar
- Final ~30s: land phase visible before timer expiry
- Timer expiry still triggers session finish via `useSessionTimer` (no regression)
- With `prefers-reduced-motion: reduce` enabled (OS setting): static SVG fallback, no Lottie load
- Guest and child practice routes both show upgraded timer

**Implementation Note**: After completing this phase and all automated verification passes, pause here for manual confirmation from the human that the manual testing was successful before proceeding to the next phase.

---

## Phase 3: Streak Reward + Session Transitions

### Overview

Replace the CSS toast + fixed timeout with Lottie celebration driven by player completion, add Motion overlay entrance/exit, and wrap PracticeApp phase switches in `AnimatePresence`.

### Changes Required:

#### 1. Streak reward component

**File**: `src/components/practice/StreakReward.tsx`

**Intent**: Show Lottie streak celebration when `visible`, call `onComplete` when the one-shot animation finishes (replacing `REWARD_DURATION_MS` timeout). Motion handles overlay entrance/exit. Reduced motion: restore S-02 CSS toast + short timeout fallback.

**Contract**: Props unchanged: `{ visible: boolean; onComplete: () => void }`. `loop={false}` on Lottie player. `pointer-events-none` and `aria-live="polite"` preserved. Non-blocking — practice input underneath remains interactive. `onComplete` still resets streak via existing `handleRewardComplete` in PracticeApp.

#### 2. PracticeApp phase transitions

**File**: `src/components/practice/PracticeApp.tsx`

**Intent**: Wrap picker, session, and summary render branches in `AnimatePresence` with `mode="wait"` so phase changes animate enter/exit instead of hard swapping DOM.

**Contract**: Each phase root is a direct `motion.div` child of `AnimatePresence` with a stable `key` matching phase (`picker` | `session` | `summary`). Use presets from `motion-presets.ts`. Reduced motion: instant transitions (`duration: 0`). Do not delay `startSet`, `finishSession`, or navigation callbacks for animation duration.

#### 3. LazyMotion wrapper (recommended)

**File**: `src/components/practice/PracticeApp.tsx` or `src/components/animation/MotionProvider.tsx` (new, optional)

**Intent**: Wrap the practice island in `LazyMotion` + `domAnimation` feature pack to keep client chunk smaller per research (~4.6 KB initial vs ~34 KB full).

**Contract**: All `motion.*` / `m.*` usage in practice tree goes through the lazy provider. If bundle size after build is already acceptable, a single-file `motion` import is acceptable — prefer LazyMotion unless it complicates AnimatePresence setup.

### Success Criteria:

#### Automated Verification:

- Lint passes: `npm run lint`
- Build succeeds: `npm run build`
- No references to `REWARD_DURATION_MS` fixed timeout in streak path when Lottie loaded (reduced-motion fallback may retain short timeout)

#### Manual Verification:

- Answer 3 problems correctly in a row: Lottie celebration appears, dismisses when animation completes, streak counter resets
- Can continue answering during celebration (non-blocking)
- Picker → session → summary transitions animate smoothly
- Play again returns to session with rocket launch replaying
- Reduced motion: CSS streak toast fallback works
- Guest session behaves identically to child session for animations

**Implementation Note**: After completing this phase and all automated verification passes, pause here for manual confirmation from the human that the manual testing was successful before proceeding to the next phase.

---

## Testing Strategy

### Unit Tests:

No app test runner configured. Phase logic in `getRocketPhase` is the best candidate for future unit tests if a runner is added; not in scope for S-04.

### Integration Tests:

None configured. Manual practice flow serves as integration verification.

### Manual Testing Steps:

1. Child account: sign in → practice → start addition set → observe full 5-min rocket phase cycle (or temporarily lower `SESSION_DURATION_SECONDS` in dev for faster boundary testing)
2. Trigger 3-in-a-row reward mid-session; verify non-blocking input and completion-driven dismiss
3. Let timer expire; confirm summary transition animates and session saves
4. Guest route: repeat steps 1–3 without login
5. Enable OS reduced motion; confirm SVG/CSS fallbacks, no WASM Lottie load
6. Throttle network (DevTools): confirm lazy Lottie load shows graceful fallback without crash
7. Run `npm run build`; spot-check client chunk size increase is acceptable

## Performance Considerations

- Lottie runtime + WASM and Motion add to the `PracticeApp` client chunk — measure with build output after Phase 1
- `.lottie` files served as static Workers Assets (no Worker script size impact)
- Lazy-import dotLottie; prefer LazyMotion for DOM animations
- Fly-phase Lottie loops — keep file size small (<100 KB each target)
- Do not import dotLottie at module top level in SSR-rendered trees

## Migration Notes

No data migration. Visual-only upgrade; S-02 behavioral contracts preserved. Rollback: revert component changes and remove animation dependencies — S-02 CSS/SVG code paths remain as reduced-motion fallback.

## References

- Research: `context/changes/animation-lib-review/research.md`
- Platform strategy: `context/changes/animation-lib-review/review.md`
- dotLottie API: `context/changes/animation-lib-review/lottie-dotlottie.md`
- Motion API: `context/changes/animation-lib-review/motion-react.md`
- Roadmap S-04: `context/foundation/roadmap.md`
- Current timer: `src/components/practice/RocketTimer.tsx`
- Current reward: `src/components/practice/StreakReward.tsx`
- Session orchestration: `src/components/practice/PracticeApp.tsx`

## Implementation addendum (2026-07-11): lottie-web runtime pivot

After Phase 1 landed with `@lottiefiles/dotlottie-react` + `.lottie` URLs (commit `ddb3b77`), local Cloudflare/workerd dev showed mid-request re-bundling and WASM load instability. Phase 2–3 manual testing on the committed stack was blocked until the player layer was reworked.

**Runtime stack (as implemented):**

| Planned (Phase 1 contract) | As-built |
|---|---|
| `@lottiefiles/dotlottie-react` | `lottie-web` ^5.13.0 |
| `animationUrl()` → `/animations/<slug>.lottie` | `animationUrl()` → `/animations/<slug>.json` |
| Dynamic `import()` in `DotLottiePlayer` | Static `/animations/lottie.min.js` via `src/lib/animation/lottie-script.ts` |
| — | Parallel `.json` files committed alongside original `.lottie` archives |

**Rationale:** Vendored lottie-web loaded from Workers static assets avoids Vite bundling dotLottie/WASM in the Astro 6 + Cloudflare adapter dev loop. Behavioral contracts unchanged: client-only load, reduced-motion skip, completion events for one-shot animations.

**Additional Phase 1 artifacts (dev-only):**

- `src/pages/animations/preview.astro` + `AnimationPreview.tsx` — local catalog preview at `/animations/preview` (replaces deleted `public/animations/preview.html`)
- `public/animations/test.html` — lottie-web smoke page (not linked from app)

**Hook fix:** `useReducedMotion` lazy-inits from `window.matchMedia` on first client render (not `useState(false)` until effect) so Lottie import does not start before OS preference is known.

## Implementation addendum (2026-07-11): auth SubmitButton (out of scope)

Commit `39af938` bundled a small auth fix required during Phase 3 manual testing: shared `SubmitButton` with loading spinner for native POST forms in `ChildSignInForm` / `ChildSignUpForm` (removed broken `useFormStatus` usage). Not part of S-04 animation scope but kept in the same commit to unblock practice-session verification.

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Animation Platform Foundation

#### Automated

- [x] 1.1 Dependencies install cleanly: `npm install` — ddb3b77
- [x] 1.2 Lint passes: `npm run lint` — ddb3b77
- [x] 1.3 Production build succeeds: `npm run build` — ddb3b77
- [x] 1.4 All four `.lottie` files exist under `public/animations/` — ddb3b77
- [x] 1.5 `catalog-animations.ts` and `rocket-phases.ts` export without TypeScript errors (verified via build) — ddb3b77

#### Manual

- [x] 1.6 ATTRIBUTION.md accurately records each asset's source and license — ddb3b77
- [x] 1.7 Selected assets visually match cosmic/kid aesthetic (rocket + celebration, not generic corporate loaders) — ddb3b77

### Phase 2: Rocket Timer Upgrade

#### Automated

- [x] 2.1 Lint passes: `npm run lint` — 0055a08
- [x] 2.2 Build succeeds: `npm run build` — 0055a08

#### Manual

- [x] 2.3 Start a practice session: rocket shows launch animation in first ~15s — 0aff9c5
- [x] 2.4 Mid-session (~2–4 min): rocket in fly phase, smoothly tracking progress bar — 0aff9c5
- [x] 2.5 Final ~30s: land phase visible before timer expiry — 0aff9c5
- [x] 2.6 Timer expiry still triggers session finish via `useSessionTimer` (no regression) — 0aff9c5
- [x] 2.7 With `prefers-reduced-motion: reduce` enabled (OS setting): static SVG fallback, no Lottie load — 0aff9c5
- [x] 2.8 Guest and child practice routes both show upgraded timer — 0aff9c5

### Phase 3: Streak Reward + Session Transitions

#### Automated

- [x] 3.1 Lint passes: `npm run lint` — 39af938
- [x] 3.2 Build succeeds: `npm run build` — 39af938
- [x] 3.3 No references to `REWARD_DURATION_MS` fixed timeout in streak path when Lottie loaded (reduced-motion fallback may retain short timeout) — 39af938

#### Manual

- [x] 3.4 Answer 3 problems correctly in a row: Lottie celebration appears, dismisses when animation completes, streak counter resets — 0aff9c5
- [x] 3.5 Can continue answering during celebration (non-blocking) — 0aff9c5
- [x] 3.6 Picker → session → summary transitions animate smoothly — 0aff9c5
- [x] 3.7 Play again returns to session with rocket launch replaying — 0aff9c5
- [x] 3.8 Reduced motion: CSS streak toast fallback works — 0aff9c5
- [x] 3.9 Guest session behaves identically to child session for animations — 0aff9c5
