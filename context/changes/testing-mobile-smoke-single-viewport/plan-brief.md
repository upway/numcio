# Mobile Smoke (Single Viewport) — Plan Brief

> Full plan: `context/changes/testing-mobile-smoke-single-viewport/plan.md`
> Research: `context/changes/testing-mobile-smoke-single-viewport/research.md`

## What & Why

Phases 1–2 protect auth and practice **logic/API** with Vitest. Phase 3 adds the missing **browser layer**: one Chromium mobile viewport proving children can sign in and complete a practice session on a narrow phone layout. This closes test-plan risks **#1** (mobile auth + visible sign-in error parity) and **#2** (mobile practice flow through summary).

## Starting Point

Vitest covers sign-in API error parity (`signin.test.ts:53-77`) and practice domain helpers. No Playwright, no e2e script, §6.3 cookbook TBD. Mobile layout explicitly deferred from Phases 1–2.

## Desired End State

`npm run test:e2e` runs two smoke specs at iPhone 13 viewport: auth login + visible generic error parity, and authenticated practice start → answer → rocket → clock-expired summary. §6.3 documents how to add future e2e tests. CI wiring remains Phase 4.

## Key Decisions Made

| Decision         | Choice                                                     | Why (1 sentence)                                                             | Source          |
| ---------------- | ---------------------------------------------------------- | ---------------------------------------------------------------------------- | --------------- |
| Viewport         | iPhone 13 (390×844) via Playwright `devices`               | Single concrete profile satisfies "one mobile viewport" without matrix       | Research / Plan |
| Auth scope       | Sign-in happy path + error parity (skip signup happy path) | API parity already integration-tested; login exercises picture picker layout | Research / Plan |
| Practice path    | Authenticated child (not guest)                            | Exercises full flow including optional complete API                          | Research / Plan |
| Timer strategy   | Playwright clock fast-forward                              | 300s real wait is impractical for smoke                                      | Research / Plan |
| Oracle source    | `GENERIC_ERROR` from fixtures                              | Independent of re-reading `signin.ts` in browser test                        | Research / Plan |
| Rocket assertion | Container visible; avoid Lottie frame checks               | Progress bar is `aria-hidden`; minimum signal without flake                  | Research / Plan |
| CI               | Local-only for now                                         | Phase 4 adds workflow gates                                                  | Test plan       |

## Scope

**In scope:** Playwright bootstrap, auth mobile spec, practice mobile spec with clock, §6.3 cookbook, deferrals doc.

**Out of scope:** Browser matrix, signup e2e, axe-core, CI YAML, Vitest duplication, reward-overlay UI fix, `@testing-library/react`.

## Architecture / Approach

Playwright `globalSetup` reuses `setupIntegration()` seeding. Browser helpers in `tests/e2e/helpers/` mirror fixture constants. Two specs under `tests/e2e/` run against `astro dev` via `webServer`. Auth spec asserts visible error text; practice spec installs clock before session, submits one answer, fast-forwards to summary.

## Phases at a Glance

| Phase                    | What it delivers                          | Key risk                               |
| ------------------------ | ----------------------------------------- | -------------------------------------- |
| 1. Playwright bootstrap  | Config, script, global setup, auth helper | Supabase gating / dev server startup   |
| 2. Auth mobile smoke     | Login + visible error parity              | Picture grid locators without test IDs |
| 3. Practice mobile smoke | Answer → rocket → clock → summary         | Clock + Lottie timing flake            |
| 4. Cookbook + deferrals  | §6.3 + documented gaps                    | None                                   |

**Prerequisites:** Local Supabase (`npx supabase start`), `.env.test` vars, `npx playwright install chromium`.

**Estimated effort:** ~1–2 sessions across 4 phases.

## Open Risks & Assumptions

- Picture picker locators may need refinement if grid markup changes — prefer fieldset order over brittle CSS.
- Lottie animations may require `waitFor` on fallback SVG path in reduced-motion scenarios.
- Submit button (~36px) may fail manual touch-target review — documented in deferrals, not fixed in this phase.

## Success Criteria (Summary)

- Child can log in via browser on 390px viewport and see identical generic errors for wrong password vs unknown user.
- Authenticated child can answer once, see rocket UI, and reach summary without real-time 300s wait.
- §6.3 tells the next contributor how to add e2e tests without reading the full change history.
