# Animation Library Review

**Purpose:** Inform roadmap slice S-04 (`platform-game-animations`) and future child-friendly motion across numcio.  
**Date:** 2026-07-11  
**Scope:** Platform-wide animation strategy — not rocket-only.

---

## Context

numcio needs game-like, child-friendly motion: rocket timer phases (start / fly / land), streak rewards, avatar reactions, session transitions, and future gamification. Today avatars are static SVGs; the rocket timer slides on a bar with minimal CSS; streak rewards are basic CSS.

The goal is a **shared animation platform** that scales beyond the rocket — same system for avatars, celebrations, UI delight, and future features.

---

## Key Conclusion

**Do not pick one library for everything.** Use a two-layer platform:

| Layer | Role | Handles |
|-------|------|---------|
| **Lottie / dotLottie** | Designed character & celebration animations (asset-based) | Rocket phases, confetti, trophies, avatar reactions, illustrated UI moments |
| **Motion** | Code-driven UI motion | Timer sync, card transitions, button feedback, layout reveals |

Lottie covers illustrated/game motion. Motion covers programmatic movement tied to app state. Together they cover the full platform without heavier alternatives (GSAP, Three.js, Rive) as the primary stack.

---

## Why This Fits numcio

- Matches existing **catalog pattern** for assets — extend to an animation catalog with slugs (same idea as avatar images).
- One shared player for all illustrated motion; one motion library for transitions.
- Large free asset ecosystem — not locked to rocket-only art.
- Aligns with S-04: shared library reused for streak rewards, session transitions, and future UI motion.
- Can ship entirely on **$0** using free players and free community assets.

---

## Cost Summary

| What | Free? | Paid only if… |
|------|-------|---------------|
| Lottie / dotLottie player | Yes | Never required |
| Motion library | Yes | Optional premium extras (not needed for MVP) |
| GSAP, Anime.js, canvas celebration libs | Yes | — |
| CSS (current approach) | Yes | — |
| Animation assets (Lottie JSON) | Many free | Premium packs on marketplaces (~$19+/mo) |
| Rive | Partial free tier | Proprietary format; more limited free library |

**Bottom line:** A polished animation platform is achievable at zero subscription cost. Spending is optional for premium art packs or custom designer work.

---

## Asset Sources (Lottie ecosystem)

LottieFiles is both a **marketplace** (download animations) and a **platform** (editor, hosting). Competitors mostly replace the marketplace; the same free player works with assets from anywhere.

**Primary hub:** LottieFiles — largest library, best variety for a long-term animation catalog.

**Free supplements worth knowing:**

| Source | Strength | Trade-off |
|--------|----------|-----------|
| Google Noto Emoji | Official free rocket & emoji reactions; no account | Emoji style only |
| Creattie | Good free illustrations; low friction | Smaller than LottieFiles |
| Lordicon | Icons with states (idle / hover / click) | Attribution on free tier |
| useAnimations | Clearest license (MIT, no credit) | Small curated set, UI-only |
| IconScout / Icons8 | Large libraries | Stricter free rules (attribution or visible link) |

**Licensing for a kids commercial app:** Prefer MIT or Lottie Simple License. CC BY 4.0 (Noto) is fine with small credit. Avoid sources requiring a visible third-party link in the product UI unless willing to pay.

---

## What We Evaluated and Rejected as Primary Stack

| Option | Why not primary |
|--------|-----------------|
| **Rive** | Strong for interactive avatars later, but different format/player, redesign cost, limited free tier — evaluate when avatar progression unlocks |
| **GSAP** | Powerful timelines, fully free since 2025, but heavier and more imperative than needed for MVP |
| **Three.js** | Free but overkill for 2D kid-friendly UI |
| **Fireworks / confetti-only libs** | Good for one-off celebrations, not a platform catalog |
| **CSS only** | Zero cost fallback, but insufficient for game-like rocket phases and rich avatar reactions |

---

## Platform Vision (conceptual)

Extend the asset catalog idea to animations:

- Central registry: slug → animation definition (source, loop, when to play)
- One shared wrapper component for all Lottie usage
- Optional shared motion presets for common UI transitions
- Avatar slugs follow same pattern: static SVG today, Lottie reaction overlays later without rewriting flows

**Starter animation catalog to plan:**

| Slug | Used in |
|------|---------|
| `rocket-launch` / `rocket-fly` / `rocket-land` | Timer phases |
| `streak-reward` | 3-in-a-row celebration |
| `session-complete` | Summary screen |
| `answer-correct` | Per-answer feedback |
| `avatar-celebrate` | Generic avatar reaction |
| `avatar-{slug}-idle` / `avatar-{slug}-celebrate` | Per-avatar states (future) |

---

## Feature Mapping

| Feature | Today | With platform stack |
|---------|-------|---------------------|
| Avatar picker | Static SVG | Same + optional idle animation on select |
| Practice header avatar | Static | Idle loop; celebrate on streak |
| Rocket timer | SVG slide on bar | Lottie phases + motion for bar sync |
| 3-in-a-row reward | CSS | Lottie confetti + avatar celebrate |
| Session summary | Text/score | Trophy animation + motion entrance |
| Guest → signup prompt | Static | Illustrated “save progress” moment |
| Future avatar unlock | — | Same catalog + player |

---

## Resolved Unknowns (for S-04 planning)

| Roadmap unknown | Answer |
|-----------------|--------|
| Which library fits Astro + React + Cloudflare? | Lottie player + Motion in React islands; assets served as static files |
| Sprite vs vector vs procedural? | **Vector (Lottie)** for illustrated motion; **procedural (Motion)** for state-synced movement; sprites not needed |
| Bundle / complexity risk? | Real but manageable — dotLottie files are small; avoid 3D and heavy timeline libs for MVP |

---

## Open Thoughts for Future Work

1. **Start with catalog + wrapper**, not individual one-off integrations — every new animation should be a slug, not a bespoke component.
2. **LottieFiles as primary asset hub**; pull from Noto/Creattie when style or license fits better.
3. **Keep CSS as fallback** for environments where animation load should stay minimal.
4. **Revisit Rive** when interactive avatar state machines become a product requirement (avatar unlock progression off parked list).
5. **Custom brand animations** are a design investment, not a library decision — budget designer time if stock art feels generic.
6. **Attribution policy** should be decided once (footer, about page, or credits screen) before pulling from mixed free sources.

---

## Recommendation

**Adopt for S-04:**

1. Lottie / dotLottie — platform player for all illustrated motion  
2. Motion — code-driven transitions and timer-synced movement  
3. Animation catalog — central slug registry mirroring existing asset catalog pattern  
4. LottieFiles primary + Google Noto / Creattie / Lordicon as free backups  

**Next step:** Run `/10x-plan platform-game-animations` to turn this into an implementation plan.

---

## Context7 documentation

Implementation reference fetched from Context7 (2026-07-11):

| File | Library | Context7 ID |
|------|---------|-------------|
| [lottie-dotlottie.md](./lottie-dotlottie.md) | `@lottiefiles/dotlottie-react` | `/lottiefiles/dotlottie-web` |
| [motion-react.md](./motion-react.md) | `motion` | `/websites/motion_dev` |
