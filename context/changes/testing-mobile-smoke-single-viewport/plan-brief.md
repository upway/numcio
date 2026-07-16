# Mobile Smoke (Single Viewport) — Plan Brief

> Full plan: `context/changes/testing-mobile-smoke-single-viewport/plan.md`
> Research: `context/changes/testing-mobile-smoke-single-viewport/research.md`

## What & Why

Phases 1–2 protect auth and practice **logic/API** with Vitest. Phase 3 adds the missing **browser layer**: Chromium on **desktop and mobile** proving children can **start** practice, plus mobile-only in-session flow. For risk **#2**, the **most important** failure is a logged-in child who **cannot start** a session on **any** browser (e.g. DB unreachable → empty catalog, disabled **Start**). E2e proves the inverse on seeded Supabase on **desktop and mobile** first; answer → rocket → summary stays mobile-only.

## Starting Point

Vitest covers sign-in API error parity (`signin.test.ts:53-77`) and practice domain helpers. No Playwright, no e2e script, §6.3 cookbook TBD. Mobile layout explicitly deferred from Phases 1–2.

## Desired End State

`npm run test:e2e` runs: auth login + error parity (mobile only); **`practice-start` on desktop 1280×720 and mobile iPhone 13** (primary #2); **`practice-mobile` in-session flow** (mobile only). §6.3 documents patterns. CI wiring remains test-plan Phase 4.

## Key Decisions Made

| Decision         | Choice                                                     | Why (1 sentence)                                                             | Source          |
| ---------------- | ---------------------------------------------------------- | ---------------------------------------------------------------------------- | --------------- |
| Viewport         | Desktop 1280×720 **and** iPhone 13 (two Playwright projects) | Session **Start** is viewport-agnostic; in-session layout mobile-only          | User / Plan     |
| Auth scope       | Sign-in happy path + error parity (skip signup happy path) | API parity already integration-tested; login exercises picture picker layout | Research / Plan |
| Practice path    | **Start** on desktop + mobile; full flow mobile-only         | Session start blocked when SSR catalog empty — not mobile-specific             | User / Plan     |
| Timer strategy   | Playwright clock fast-forward                              | 300s real wait is impractical for smoke                                      | Research / Plan |
| Oracle source    | `GENERIC_ERROR` from fixtures                              | Independent of re-reading `signin.ts` in browser test                        | Research / Plan |
| Rocket assertion | Container visible; avoid Lottie frame checks               | Progress bar is `aria-hidden`; minimum signal without flake                  | Research / Plan |
| CI               | Local-only for now                                         | Phase 4 adds workflow gates                                                  | Test plan       |

## Scope

**In scope:** Playwright bootstrap (desktop + mobile projects), auth mobile spec, `practice-start` (both viewports), `practice-mobile` with clock, §6.3 cookbook, deferrals doc.

**Out of scope:** Browser matrix, signup e2e, axe-core, CI YAML, Vitest duplication, reward-overlay UI fix, `@testing-library/react`.

## Architecture / Approach

Playwright `globalSetup` reuses seeding. Two Chromium projects: **desktop** (1280×720) and **mobile** (iPhone 13). `practice-start.spec.ts` runs on both; `auth-mobile` and `practice-mobile` mobile-only. Shared `assertCanStartPracticeSession` helper.

## Phases at a Glance

| Phase                    | What it delivers                                      | Key risk                                        |
| ------------------------ | ----------------------------------------------------- | ----------------------------------------------- |
| 1. Playwright bootstrap  | Config (desktop + mobile), script, global setup       | Supabase gating / dev server startup            |
| 2. Auth mobile smoke     | Login + visible error parity                          | Picture grid locators without test IDs          |
| 3. Practice session start| **Start** on desktop **and** mobile                   | Empty catalog / disabled Start (all browsers)   |
| 4. Practice mobile in-session | Answer → rocket → clock → summary (mobile)       | Clock + Lottie flake                            |
| 5. Cookbook + deferrals  | §6.3 + documented gaps                                | None                                            |

**Prerequisites:** Local Supabase (`npx supabase start`), `.env.test` vars, `npx playwright install chromium`.

**Estimated effort:** ~1–2 sessions across 4 phases.

## Open Risks & Assumptions

- Picture picker locators may need refinement if grid markup changes — prefer fieldset order over brittle CSS.
- Lottie animations may require `waitFor` on fallback SVG path in reduced-motion scenarios.
- Submit button (~36px) may fail manual touch-target review — documented in deferrals, not fixed in this phase.

## Success Criteria (Summary)

- Child can log in via browser on 390px viewport and see identical generic errors for wrong password vs unknown user.
- Authenticated child sees seeded set, **Start** enabled, and click enters session on **desktop and mobile** (DB-backed catalog loaded).
- Authenticated child can answer once, see rocket UI, and reach summary on mobile without real-time 300s wait.
- §6.3 tells the next contributor how to add e2e tests without reading the full change history.
