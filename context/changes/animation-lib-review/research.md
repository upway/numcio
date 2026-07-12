---
date: 2026-07-11T13:54:00+02:00
researcher: Cursor Agent
git_commit: e35771a79366dedffc051f898ba8f77fb842ca79
branch: main
repository: numcio
topic: "Compatibility of Lottie/dotLottie and Motion with codebase for S-04 platform-game-animations"
tags: [research, codebase, animations, lottie, motion, s-04, rocket-timer, streak-reward]
status: complete
last_updated: 2026-07-11
last_updated_by: Cursor Agent
---

# Research: Lottie/dotLottie + Motion compatibility for S-04

**Date**: 2026-07-11T13:54:00+02:00  
**Researcher**: Cursor Agent  
**Git Commit**: e35771a79366dedffc051f898ba8f77fb842ca79  
**Branch**: main  
**Repository**: numcio (upway/numcio)

## Research Question

Review the numcio codebase and decide whether `context/changes/animation-lib-review/lottie-dotlottie.md` and `context/changes/animation-lib-review/motion-react.md` are compatible with it, to implement **S-04: platform-game-animations** from `context/foundation/roadmap.md`.

## Summary

**Both libraries are compatible with the codebase and are the right fit for S-04.** The existing stack (Astro 6 SSR, React 19 islands, Cloudflare Workers, Tailwind 4, catalog-asset pattern) aligns with the two-layer strategy already documented in the animation-lib-review:

| Library | Package | Compatibility | Role in S-04 |
|---------|---------|---------------|--------------|
| **dotLottie** | `@lottiefiles/dotlottie-react` | ✅ Compatible with guardrails | Illustrated rocket phases, streak celebration, future avatar reactions |
| **Motion** | `motion` (`motion/react`) | ✅ Fully compatible | Timer bar sync, phase transitions, button feedback, layout reveals |

**Verdict:** Adopt both for S-04. They complement each other rather than compete. S-02 shipped minimal CSS/SVG placeholders (`RocketTimer`, `StreakReward`); S-04 upgrades those surfaces without changing behavioral contracts (5-min visual timer, 3-in-a-row threshold, non-blocking reward).

**One required guardrail:** dotLottie uses Canvas/WASM and must render **client-only** (`client:only="react"` wrapper or dynamic import in `useEffect`). Motion can live in the existing `client:load` `PracticeApp` tree; prefer `LazyMotion` to control bundle size.

## Detailed Findings

### S-04 requirements (roadmap)

From `context/foundation/roadmap.md`:

- **Outcome:** Game-like rocket timer with distinct start, flight, and landing animations; shared animation library reused for streak rewards, session transitions, and future UI motion.
- **PRD refs:** FR-006 (rocket visual timer, not a clock), FR-007 (reward at 3 correct in a row).
- **Prerequisites:** S-02 (done).
- **Resolved unknowns (animation-lib-review):** Vector (Lottie) for illustrated motion; procedural (Motion) for state-synced movement; both run in React islands with static assets in `public/`.

### Current animation baseline (S-02)

| Component | Implementation | S-04 upgrade target |
|-----------|----------------|---------------------|
| `RocketTimer.tsx` | Static SVG slides on progress bar via inline `left`; no phases, no CSS transition | Lottie `rocket-launch` / `rocket-fly` / `rocket-land` + Motion for smooth bar sync |
| `StreakReward.tsx` | `tw-animate-css` fade/zoom toast; fixed 1500ms timeout | Lottie one-shot celebration; `onComplete` from player |
| `PracticeApp.tsx` | Hard phase switch (`picker` → `session` → `summary`) | `AnimatePresence` for enter/exit |
| Asset pattern | `catalog-assets.ts` slug → `/catalog/...` SVG URLs | Extend to `catalog-animations.ts` slug → `/animations/*.lottie` |

Timer authority remains in `useSessionTimer` (100ms poll, `elapsedSeconds`). Animation components should stay presentational — do not reintroduce dual clocks (lesson from S-02 impl review).

### dotLottie compatibility

**Stack fit:**

- React 19 + Vite 7: standard npm install; no Astro-specific adapter config required.
- Astro islands: documented in `lottie-dotlottie.md` — use in React islands only (`client:load` / `client:visible`).
- Cloudflare Workers: player runs in the **browser**; `.lottie` files served as static assets from `public/` via Workers Assets (same pattern as `public/catalog/avatars/rocket.svg`).
- Worker script size limits are unaffected — animation runtime is client-side JS + static asset fetches.

**Integration points:**

- Replace static `<img src={rocketImageUrl()}>` in `RocketTimer.tsx` with phase-aware Lottie player.
- Replace CSS toast in `StreakReward.tsx` with one-shot Lottie (`loop={false}`) and player `onComplete` / ref callback instead of fixed timeout.
- Playback control via `dotLottieRefCallback` supports seek/play/pause for phase orchestration (launch → fly → land at expiry).

**Guardrails:**

1. **No SSR of dotLottie** — wrap in `client:only="react"` or lazy-import inside `useEffect`. Top-level import in `client:load` tree may fail during `react-dom/server` render in workerd.
2. **Asset pipeline** — add `public/animations/` and catalog helpers mirroring `catalog-assets.ts`.
3. **Dev stability** — if Cloudflare dev reloads regress after install, add packages to `astro.config.mjs` `vite.ssr.optimizeDeps.include` (precedent: `bcryptjs` handling).

### Motion compatibility

**Stack fit:**

- Works with Vite, React 19, and Tailwind 4 (use `className` for static styles, Motion props for dynamic motion — per `motion-react.md`).
- Compatible with shadcn/ui pattern (`src/components/ui/button.tsx`) — wrap or extend with `motion.button`.
- SSR-safe for static `initial`/`animate` states in `client:load` islands.
- Bundle: full `motion` ~34 KB min; `LazyMotion` + `m` ~4.6 KB initial with async feature loading — recommended for practice page.

**Integration points:**

- `RocketTimer`: animate progress bar width and rocket X position synced to `elapsedSeconds` / `progress`.
- `PracticeApp`: `AnimatePresence` for picker ↔ session ↔ summary transitions.
- `StreakReward`: entrance/exit alongside Lottie overlay.
- `AnswerInput` / `SessionSummary`: `whileTap`, stagger variants for child-friendly feedback.

**No special Cloudflare or Astro config required.**

### Two-layer strategy validation

The animation-lib-review recommendation holds against live code:

| Concern | Lottie/dotLottie | Motion |
|---------|------------------|--------|
| Rocket start/fly/land phases | ✅ Designed illustrated assets | ⚠️ Possible but poor fit for rich character art |
| Timer progress sync | ⚠️ Frame seeking is awkward for continuous progress | ✅ `animate={{ x: progress * trackWidth }}` |
| Streak confetti/celebration | ✅ Asset-based, reusable catalog | ⚠️ Code-only confetti is weaker for kids |
| Button/card transitions | ❌ Overkill | ✅ Gestures, layout, stagger |
| Shared platform catalog | ✅ slug → `.lottie` src | ✅ shared motion presets module |

Using both is **more compatible** with S-04's "shared animation library" goal than picking one library for everything.

### Bundle and deployment impact

| Asset | Where it lives | Workers impact |
|-------|----------------|----------------|
| `motion` JS | Client island chunk in `dist/` | Static asset, not Worker script |
| `@lottiefiles/dotlottie-react` + WASM | Client island chunk | Static asset |
| `.lottie` files | `public/animations/` → `dist/` | Workers Assets binding |

Roadmap risk ("bundle weight and asset-pipeline work") is real but manageable. S-04 explicitly sequenced after S-02 so the practice loop exists to animate against.

## Code References

- `src/components/practice/RocketTimer.tsx:8-38` — current static SVG timer (upgrade target)
- `src/components/practice/StreakReward.tsx:4-49` — current CSS reward overlay (upgrade target)
- `src/components/practice/PracticeApp.tsx:146-218` — timer wiring, streak trigger, phase layout
- `src/components/hooks/useSessionTimer.ts:3-49` — authoritative session clock
- `src/lib/catalog-assets.ts:1-14` — slug → URL pattern to extend for animations
- `src/pages/practice.astro:58-66` — `PracticeApp` mounted with `client:load`
- `src/styles/global.css:2` — `tw-animate-css` (keep as fallback)
- `astro.config.mjs:10-43` — SSR + Cloudflare adapter + Vite optimizeDeps
- `wrangler.jsonc:7-11` — Workers Assets from `./dist`
- `package.json:16-38` — no animation libs installed yet (only `tw-animate-css`)

## Architecture Insights

1. **Single practice island** — All gamification state lives in `PracticeApp`; animation libs add to this island's client chunk, not the Worker SSR bundle.
2. **Catalog pattern is established** — `passwordImageUrl`, `avatarImageUrl`, `rocketImageUrl` provide a clear template for `animationUrl(slug)` and a central animation registry.
3. **Timer/reward contracts are stable** — S-04 is a visual upgrade; preserve `SESSION_DURATION_SECONDS`, `STREAK_REWARD_THRESHOLD`, non-blocking reward, streak reset after animation.
4. **Phase enum opportunity** — S-04 can introduce explicit rocket phases (`launch` | `fly` | `land`) derived from `elapsedSeconds` and `isExpired`, replacing the current single progress value.
5. **CSS fallback** — Keep `tw-animate-css` for reduced-motion or load-failure paths per animation-lib-review.

## Historical Context (from prior changes)

- `context/archive/2026-06-28-addition-practice-session/plan.md` — S-02 deliberately chose lightweight CSS/SVG; no framer-motion or heavy libs.
- `context/archive/2026-06-28-addition-practice-session/reviews/impl-review.md` — fixed dual-clock bug; rocket must stay visual-only.
- `context/changes/animation-lib-review/review.md` — two-layer platform recommendation; resolves S-04 roadmap unknowns.
- `context/changes/animation-lib-review/lottie-dotlottie.md` — dotLottie React API, playback control, numcio integration notes.
- `context/changes/animation-lib-review/motion-react.md` — Motion gestures, variants, AnimatePresence, Tailwind coexistence.
- `context/changes/guest-practice-session/plan.md` — guest flow reuses S-02 timer/reward; S-04 polish applies to guest sessions automatically via shared components.

## Related Research

- `context/changes/animation-lib-review/review.md` — platform-wide animation strategy (input to this research)
- `context/changes/animation-lib-review/lottie-dotlottie.md` — dotLottie implementation reference
- `context/changes/animation-lib-review/motion-react.md` — Motion implementation reference

## Open Questions

1. **Asset selection** — Which free Lottie assets (LottieFiles, Noto Emoji, Creattie) match numcio's cosmic/kid aesthetic? Design decision, not a compatibility blocker.
2. **Reduced motion** — Should `prefers-reduced-motion` skip Lottie and use CSS fallback? Recommended for accessibility; not yet implemented.
3. **`client:only` vs lazy import** — Team preference for dotLottie wrapper pattern; both work.
4. **Bundle budget** — Acceptable max JS increase for practice island? Measure after install with `npm run build` + chunk analysis.

## Recommendation

**Proceed with both libraries for `/10x-plan platform-game-animations`.**

Suggested implementation scaffolding (for planning, not prescriptive):

1. `npm install @lottiefiles/dotlottie-react motion`
2. `src/lib/catalog-animations.ts` — slug registry
3. `src/components/animation/DotLottiePlayer.tsx` — client-only wrapper with `onComplete`
4. `src/components/animation/motion-presets.ts` — shared variants
5. `public/animations/` — `.lottie` assets
6. Refactor `RocketTimer.tsx`, `StreakReward.tsx`; add phase transitions in `PracticeApp.tsx`
7. Optional: extend `astro.config.mjs` optimizeDeps if dev regressions appear
