# Platform Game Animations — Plan Brief

> Full plan: `context/changes/platform-game-animations/plan.md`
> Research: `context/changes/animation-lib-review/research.md`

## What & Why

S-04 upgrades the practice session from placeholder CSS/SVG motion to a game-like rocket timer with distinct launch, flight, and landing phases, plus a shared animation platform for streak rewards and session transitions. The goal is FR-006/FR-007 polish — timed practice should feel like play, not homework — without changing scoring, timer authority, or session persistence contracts from S-02.

## Starting Point

S-02 shipped `RocketTimer` (static SVG sliding on a bar), `StreakReward` (CSS toast + 1500ms timeout), and hard phase switches in `PracticeApp`. Animation-lib-review research confirmed dotLottie + Motion are compatible with Astro 6 SSR, React 19, and Cloudflare Workers. No animation libraries are installed yet.

## Desired End State

During practice, children see illustrated rocket phases synced to elapsed time, a Lottie streak celebration that dismisses when the animation completes, and smooth picker ↔ session ↔ summary transitions. A reusable catalog (`catalog-animations.ts`), client-only `DotLottiePlayer`, and `motion-presets.ts` support future gamification. `prefers-reduced-motion` falls back to the existing S-02 visuals.

## Key Decisions Made

| Decision | Choice | Why (1 sentence) | Source |
|----------|--------|------------------|--------|
| Animation libraries | dotLottie + Motion (two-layer) | Illustrated assets for rocket/streak; code-driven motion for timer sync and transitions | Research |
| Motion scope | Rocket + streak + PracticeApp phase transitions | Hits roadmap "session transitions" without AnswerInput micro-interaction scope creep | Plan |
| Rocket phase timing | ~5% launch / ~85% fly / ~10% land | Punchy start, sustained flight, clear finale before expiry | Plan |
| Lottie assets | Curated free assets before ship | Kid-facing quality gate with $0 licensing from vetted sources | Plan |
| Reduced motion | CSS/SVG fallback; Motion duration 0 | Accessible default reusing proven S-02 visuals | Plan |
| dotLottie SSR | Lazy import in `useEffect` | Stays in `client:load` tree with graceful loading; avoids workerd WASM issues | Plan |

## Scope

**In scope:** Install `@lottiefiles/dotlottie-react` + `motion`; animation catalog and shared components; 4 curated `.lottie` assets; rocket phase enum; RocketTimer upgrade; StreakReward Lottie + Motion; PracticeApp `AnimatePresence` transitions; reduced-motion fallbacks; optional Vite optimizeDeps if dev regresses.

**Out of scope:** AnswerInput/ProblemCard micro-interactions; avatar reactions; custom designer assets; Rive/GSAP; API/DB changes; timer duration or scoring logic changes.

## Architecture / Approach

```
useSessionTimer (authoritative clock)
       │
       ▼
PracticeApp ── AnimatePresence ── picker | session | summary
       │
       ├── RocketTimer ── getRocketPhase(elapsed) ── DotLottiePlayer (lazy)
       │                  └── Motion: bar width + rocket X
       │
       └── StreakReward ── DotLottiePlayer (one-shot, onComplete)
                            └── Motion: overlay entrance/exit

catalog-animations.ts: slug → /animations/*.lottie
useReducedMotion(): skip Lottie, restore S-02 CSS/SVG
```

Timer stays presentational — components receive `elapsedSeconds`; they never start their own intervals.

## Phases at a Glance

| Phase | What it delivers | Key risk |
|-------|------------------|----------|
| 1. Animation platform foundation | Deps, catalog, player wrapper, presets, reduced-motion hook, curated assets | Asset licensing / aesthetic mismatch |
| 2. Rocket timer upgrade | Phased Lottie + Motion-synced progress with CSS fallback | Phase boundary flashes; dual-clock regression |
| 3. Streak reward + session transitions | Lottie celebration, AnimatePresence phase switches | Animation blocking session flow if callbacks await motion |

**Prerequisites:** S-02 complete (done). No blockers from S-03.
**Estimated effort:** ~2–3 focused sessions across 3 phases

## Open Risks & Assumptions

- Free Lottie assets may need swapping if curated picks don't match cosmic palette on first try — ATTRIBUTION.md makes swaps safe
- Client chunk size increase is acceptable but unmeasured until Phase 1 build — LazyMotion mitigates Motion cost
- dotLottie lazy load may briefly show SVG fallback on slow networks — acceptable per planning decision
- Dev server may need `optimizeDeps` tweak after install — conditional, following bcryptjs precedent

## Success Criteria (Summary)

- Rocket shows distinct launch / fly / land phases over a 5-minute session, synced to `useSessionTimer`
- 3-in-a-row streak triggers illustrated celebration that dismisses on animation complete; input stays usable
- Practice phase transitions animate; reduced motion restores S-02 fallbacks
- Shared animation infrastructure (`catalog-animations`, `DotLottiePlayer`, `motion-presets`) ready for future slices
