# Mobile Smoke (Single Viewport) — Implementation Plan

## Overview

Add the project's first **browser-layer** safety net: Playwright with Chromium on **desktop and mobile** viewports, covering test-plan risks **#1** (auth usable on narrow viewport + sign-in error parity visible in UI) and **#2** (practice usable in browser). For **#2**, the **most important** failure is a logged-in child who **cannot start** a practice session on **any** browser — e.g. DB unreachable so the SSR catalog is empty, **Start** stays disabled, or the picker never advances to the session phase. Session **Start** must be proven on **desktop and mobile**; in-session layout flow (answer → rocket → summary) remains **mobile-only**.

## Current State Analysis

- Vitest unit + integration tests ship for auth API (#7 parity) and practice domain logic (#2, #4, #5).
- **No Playwright** dependency, config, or e2e script (`package.json:15-18`).
- Auth UI at `/auth/signin`, `/auth/signup` with 44px picture targets; errors via redirect query param → `ServerError`.
- Practice at `/practice` — catalog and problems load **SSR from Supabase** (`practice.astro`); empty catalog → no enabled **Start** or "No practice sets available yet." Child cannot begin without a DB-backed seed.
- Fixture oracle: `tests/fixtures/constants.ts` (`testa` credentials, `GENERIC_ERROR`).
- Integration seeding via `tests/setup/integration.ts` — needs Playwright `globalSetup` adapter.
- §6.3 cookbook TBD; mobile smoke deferred in `testing-practice-session-domain/deferrals.md:19-23`.

## Desired End State

Developers can run `npm run test:e2e` locally (with Supabase + dev server) and get:

1. **Auth smoke** at iPhone 13 viewport: browser login with seeded `testa`; visible generic error for wrong password and unknown username (byte-identical text); picture picker tappable.
2. **Practice session start (primary #2 risk, desktop + mobile):** authenticated child lands on `/practice` on **both** desktop Chromium (1280×720) and iPhone 13 — seeded set title visible, **Start** enabled, click enters session (`Your answer` / problem visible). Proves DB-backed SSR catalog on normal browser **and** mobile.
3. **Practice in-session flow (secondary #2, mobile only):** submit correct answer, see score update and rocket bar, clock-advance to session expiry, reach **Session complete!** summary.
4. **Cookbook §6.3** documents e2e patterns, viewports, env prerequisites, and clock mocking.
5. **Deferrals** for out-of-scope items (signup happy path optional, axe-core, CI wiring, simulating mid-run DB outage in browser).

### Key Discoveries:

- API sign-in parity already proven — e2e asserts **visible DOM text**, not redirect parsing (`signin.test.ts:53-77`).
- Sign-up uses distinct error messages for invalid pictures — #1 smoke focuses **sign-in** parity per test-plan wording.
- Practice catalog is **server-rendered** — browser smoke is the cheapest proof that login + Supabase seed → visible, clickable **Start** on **desktop and mobile** (Vitest does not cover SSR picker; failure is not mobile-specific).
- No `data-testid` in practice components — use role/label selectors (`AnswerInput.tsx:33`, `SessionSummary.tsx:47`).
- `signInChild()` is Container-based — browser tests use form fill with same slugs from `CHILD_A_PICTURES`.
- CI does not run tests yet (Phase 4) — e2e is local-only with skip message when Supabase unavailable.

## What We're NOT Doing

- Full browser/device matrix (test-plan §7 negative space).
- Re-asserting API redirect errors already in Vitest integration tests.
- Sign-up happy-path e2e (login + error parity sufficient for #1 layout signal; signup distinct errors documented).
- axe-core touch-target audit (optional follow-up per `test-plan.md:87`).
- CI workflow changes (Phase 4).
- Fixing reward-overlay-during-wrong-answer UI bug (`deferrals.md:5-11`).
- Adding `@testing-library/react` or component tests.
- Real-time 300s wait in practice smoke.

## Implementation Approach

Four phases: (1) bootstrap Playwright with **desktop + mobile** Chromium projects and shared seed hook; (2) auth mobile smoke spec; (3) practice **session start** on both viewports, then mobile-only in-session smoke with clock mock; (4) cookbook + deferrals. Reuse fixture constants as oracles; extract shared browser helpers (`tests/e2e/helpers/`) mirroring integration patterns without importing Container API into browser context.

## Critical Implementation Details

**Session start is the primary #2 oracle (viewport-agnostic):** `/practice` loads `practice_sets` and `practice_problems` in `practice.astro` during SSR. If Supabase is down or unseeded, the picker shows empty/disabled **Start** on **desktop and mobile alike**. Run the same session-start assertions in **both** Playwright projects before any mobile-only in-session steps:

1. Seeded set title visible (from integration seed / `PRACTICE_SET_SLUG` catalog).
2. **Start** button enabled (`problems.length > 0`).
3. Click **Start** → session phase visible (`getByLabel('Your answer')` or operand label).

Extract shared steps to `tests/e2e/helpers/practice-start.ts` (e.g. `assertCanStartPracticeSession(page)`) so `practice-start.spec.ts` stays DRY across projects.

Only after session start passes on **both** viewports should `practice-mobile.spec.ts` install the clock and exercise answer → rocket → summary (mobile project only).

**Failure mode (document, do not fully automate in Phase 3):** When catalog is empty, child mode shows muted "No practice sets available yet." (weaker than guest `role="alert"` banner). Simulating live DB outage mid-session is deferred — happy-path e2e with seeded Supabase is the protection signal.

**Clock mocking for practice summary:** Install Playwright clock **after** session start, then fast-forward past `SESSION_DURATION_SECONDS` (300) plus buffer so `useSessionTimer` expiry fires. Do not wait real time.

**Supabase prerequisite:** E2e `globalSetup` calls the same reset/seed path as integration (`resetDatabase` + `seedTestChildren` + catalog verify). Skip entire e2e suite with actionable message when `requireSupabase()` fails — mirror integration gating.

**Generic error parity in browser:** Pick three picture slugs via button clicks in `ImagePickerGrid`, submit form, assert `page.getByText(GENERIC_ERROR)` visible. Compare unknown-user vs wrong-password error text with `toHaveText` equality — oracle from `tests/fixtures/constants.ts:27`, not from reading `signin.ts` during the test.

**Rocket progress assertion:** Progress bar lacks accessible name. Minimum viable assertion: rocket timer container visible (`.h-16` wrapper or gradient bar element) after session start; optional width/style increase after clock tick — avoid flaky Lottie frame checks.

## Phase 1: Playwright Bootstrap

### Overview

Install Playwright, add config with iPhone 13 device preset, `webServer` for `astro dev`, e2e script, and global setup for DB seed.

### Changes Required:

#### 1. Dependencies and scripts

**File**: `package.json`

**Intent**: Add Playwright test runner and npm script for one-shot e2e execution.

**Contract**: DevDependency `@playwright/test` (current stable). Script `test:e2e`: run Playwright against `tests/e2e/` (or `e2e/` at repo root — pick one and stay consistent). Document `npx playwright install chromium` in deferrals or README snippet within cookbook.

#### 2. Playwright config

**File**: `playwright.config.ts` (new)

**Intent**: Single-project Chromium mobile emulation; local dev server; global setup for Supabase seed.

**Contract**:

- `projects`: **`desktop-chromium`** — Chromium, viewport 1280×720 (normal browser); runs bootstrap + `practice-start` specs. **`mobile-chromium`** — `devices['iPhone 13']` (390×844); runs all specs including auth-mobile and practice-mobile.
- Restrict `auth-mobile.spec.ts` to mobile project only (layout risk #1). Restrict `practice-mobile.spec.ts` to mobile project only (in-session layout). `practice-start.spec.ts` runs on **both** projects.
- `webServer`: `npm run dev`, reuse existing server if running, timeout sufficient for Astro cold start.
- `globalSetup`: path to setup file that runs `setupIntegration()` or equivalent reset/seed once per run.
- `testDir`: `tests/e2e`.
- `use.baseURL`: `http://127.0.0.1:4321` (or Astro dev default).
- `retries`: 0 locally (flaky signals should fail fast during rollout).

#### 3. Global setup

**File**: `tests/e2e/global-setup.ts` (new)

**Intent**: Ensure fixture children and catalog exist before browser tests — same oracle as integration tests.

**Contract**: Import and call `setupIntegration()` from `tests/setup/integration.ts`. On failure (Supabase down), set env flag or write marker file so tests skip with message. Do not duplicate seed logic.

#### 4. Browser auth helper

**File**: `tests/e2e/helpers/auth.ts` (new)

**Intent**: DRY browser login and picture-picker interaction for auth and practice specs.

**Contract**: Export `pickPicturePassword(page, slugs)` clicking grid buttons by alt/image association or fieldset order; export `signInViaBrowser(page, username, pictures)` filling username, picking pictures, submitting, waiting for `/practice` navigation.

#### 5. Skip guard

**File**: `tests/e2e/helpers/require-e2e-env.ts` (new)

**Intent**: Skip e2e when Supabase or env vars missing — consistent with integration local-only policy.

**Contract**: Wrap `requireSupabase()` or check global-setup success; use `test.skip()` in `beforeAll` with console message pointing to `npx supabase start && npx supabase db reset`.

### Success Criteria:

#### Automated Verification:

- `npm run lint` passes
- `npm run test:unit` passes (no regression)
- `npm run test:e2e -- --list` lists specs without error (Playwright installed)

#### Manual Verification:

- With Supabase running, global setup completes and seeded `testa` exists in Studio
- Without Supabase, e2e skips with actionable message (not opaque timeout)

**Implementation Note**: After completing this phase and all automated verification passes, pause here for manual confirmation from the human that the manual testing was successful before proceeding to the next phase.

---

## Phase 2: Auth Mobile Smoke (Risk #1)

### Overview

Prove sign-in UI usable on narrow viewport and generic error parity visible in browser for wrong password vs unknown username.

### Changes Required:

#### 1. Auth smoke spec

**File**: `tests/e2e/auth-mobile.spec.ts` (new)

**Intent**: Browser-layer protection for risk #1 — layout + visible error parity (API layer already covered).

**Contract**: Tests (iPhone 13 project):

1. **Happy path login** — `signInViaBrowser` with `CHILD_A_USERNAME` + `CHILD_A_PICTURES` → lands on `/practice`, child greeting or practice UI visible.
2. **Wrong password** — known username `testa`, incorrect picture slugs → page shows `GENERIC_ERROR` text.
3. **Unknown username** — random unused username + any valid-looking slugs → same visible `GENERIC_ERROR` text.
4. **Error parity** — assert wrong-password and unknown-user error strings are identical (read text content from both runs or parameterized test).
5. **Picture picker interaction** — on sign-in page, each of three fieldsets accepts a tap/click without horizontal overflow (optional: `boundingBox` width ≤ viewport width).

Do **not** duplicate Vitest redirect parsing — assert user-visible banner via `getByText(GENERIC_ERROR)`.

#### 2. Picture picker locator strategy

**File**: `tests/e2e/helpers/auth.ts` (extend)

**Intent**: Stable selectors for mobile picture grid without adding production `data-testid`.

**Contract**: Locate picture buttons within fieldsets (fruit/animal/food legends from `PicturePasswordPicker`) or by image `alt`/position order matching seed slugs. Document locator choice in spec comment.

### Success Criteria:

#### Automated Verification:

- `npm run test:e2e -- auth-mobile` passes with local Supabase + dev server
- `npm run lint` passes

#### Manual Verification:

- Run spec headed once — picture taps work on emulated mobile; error banner readable after failed login
- Submit button usable despite ~36px height (note in deferrals if touch target gap observed)

**Implementation Note**: After completing this phase and all automated verification passes, pause here for manual confirmation from the human that the manual testing was successful before proceeding to the next phase.

---

## Phase 3: Practice Session Start — Desktop + Mobile (Risk #2 primary)

### Overview

**Primary #2 risk — all browsers:** Prove authenticated child can **start** a practice session on **desktop Chromium and mobile Chromium**. DB-backed catalog visible, **Start** enabled, click enters session. Same SSR path on normal browser and phone; both must be covered.

### Changes Required:

#### 1. Session-start helper

**File**: `tests/e2e/helpers/practice-start.ts` (new)

**Intent**: DRY session-start oracle shared by desktop and mobile specs.

**Contract**: Export `assertCanStartPracticeSession(page)` — greeting visible, seeded set title, **Start** enabled, click **Start**, assert `getByLabel('Your answer')` or operand label visible.

#### 2. Session-start spec

**File**: `tests/e2e/practice-start.spec.ts` (new)

**Intent**: Browser-layer protection for risk #2 session start on **every** Playwright project (desktop + mobile).

**Contract**:

1. Browser login as `testa` (reuse auth helper).
2. Call `assertCanStartPracticeSession(page)`.
3. No clock mocking or answer submission in this spec — start-only.

Runs automatically on `desktop-chromium` and `mobile-chromium` (default Playwright behaviour when spec is not project-gated).

#### 3. Playwright config — desktop project

**File**: `playwright.config.ts` (extend)

**Intent**: Add normal-browser project alongside existing mobile project.

**Contract**: Add `desktop-chromium` project with `viewport: { width: 1280, height: 720 }` and `browserName: 'chromium'`. Optionally use `testMatch` per project to keep auth-mobile mobile-only and practice-start on both.

### Success Criteria:

#### Automated Verification:

- `npm run test:e2e -- practice-start` passes on **both** projects with local Supabase
- `npm run lint` passes

#### Manual Verification:

- Headed desktop run: **Start** clickable; session enters after click (not stuck on empty picker)
- Headed mobile run: same on 390px

**Implementation Note**: Session start must be green on desktop **and** mobile before Phase 4 in-session work.

---

## Phase 4: Practice Mobile In-Session Smoke (Risk #2 secondary)

### Overview

**Secondary #2 — mobile layout only:** Prove in-session mobile flow — answer, score/rocket UI, clock-mocked summary — once session start is green on both viewports.

### Changes Required:

#### 1. Practice mobile spec

**File**: `tests/e2e/practice-mobile.spec.ts` (new)

**Intent**: Mobile-only in-session flow; reuses `assertCanStartPracticeSession` from Phase 3.

**Contract**: **Mobile project only** (`test.skip` when `project.name !== 'mobile-chromium'` or config `testMatch`). Flow:

1. Browser login as `testa`.
2. `assertCanStartPracticeSession(page)` (reuse helper).
3. `page.clock.install()` after session start.
4. Assert rocket timer container visible.
5. Read problem operands, fill **Your answer** with correct sum, click **Check**.
6. Assert score shows `1` (or incremented).
7. Fast-forward clock by `SESSION_DURATION_SECONDS * 1000 + buffer` ms.
8. Assert heading **Session complete!** visible; **Play again** button present.
9. Optional: network listener confirms `POST /api/practice/complete` returned 200.

#### 2. Clock helper

**File**: `tests/e2e/helpers/clock.ts` (new)

**Intent**: Encapsulate session timer fast-forward to avoid magic numbers scattered in spec.

**Contract**: Export `advancePracticeSessionToExpiry(page, durationSeconds = 300, bufferMs = 500)` wrapping `page.clock.fastForward`.

### Success Criteria:

#### Automated Verification:

- `npm run test:e2e -- practice-mobile` passes with local Supabase (mobile project only)
- `npm run test:e2e` full suite passes (desktop session-start + mobile auth + mobile in-session)
- `npm run lint` passes
- `npm run build` passes

#### Manual Verification:

- Headed mobile run: no horizontal scroll clipping rocket on 390px width
- Summary appears without waiting 5 real minutes
- With Supabase stopped after login (manual): picker shows empty/disabled state on desktop **and** mobile — note UX gap vs guest alert in deferrals

**Implementation Note**: After completing this phase and all automated verification passes, pause here for manual confirmation from the human that the manual testing was successful before proceeding to the next phase.

---

## Phase 5: Cookbook, Deferrals, and Test-Plan Sync

### Overview

Document e2e patterns for future contributors; capture known gaps; finalize rollout artifacts.

### Changes Required:

#### 1. E2e cookbook section

**File**: `context/foundation/test-plan.md`

**Intent**: Replace §6.3 TBD with actionable e2e guidance.

**Contract**: §6.3 covers: command `npm run test:e2e`, viewports (**desktop 1280×720 + iPhone 13 / Chromium**), Supabase prerequisite, spec locations (`practice-start` on both projects; `practice-mobile` mobile-only), clock mocking note for practice summary, auth helper reuse, anti-pattern "don't duplicate API integration oracles in browser."

#### 2. Deferrals

**File**: `context/changes/testing-mobile-smoke-single-viewport/deferrals.md` (new)

**Intent**: Record out-of-scope items and observed gaps for future phases.

**Contract**: Sections: **CI e2e gate** (Phase 4), **signup happy-path e2e** (login sufficient for #1), **axe-core touch targets** (optional), **submit button 36px vs 44px**, **rocket Lottie flakiness**, **Start button h-10 vs Check min-h-12**, **child empty-catalog UX** (no `role="alert"` when DB unreachable — weaker than guest banner), **simulating DB outage mid-run in e2e** (deferred).

#### 3. Change metadata

**File**: `context/changes/testing-mobile-smoke-single-viewport/change.md`

**Intent**: Mark plan complete for downstream implement/review.

**Contract**: `status: planned`, `updated: 2026-07-14`.

### Success Criteria:

#### Automated Verification:

- `npm run test:e2e` passes (full suite)
- `npm run test:run` passes (Vitest regression)
- `npm run lint` passes

#### Manual Verification:

- §6.3 readable standalone — new contributor can add an e2e spec without reading full change folder
- `deferrals.md` lists CI and axe as explicit follow-ups

**Implementation Note**: After completing this phase and all automated verification passes, pause here for manual confirmation from the human that the manual testing was successful before proceeding to the next phase.

---

## Testing Strategy

### E2e Tests (new):

- Auth (mobile only): login happy path, wrong password error, unknown user error, visible parity
- Practice session start (**desktop + mobile**): seeded catalog + enabled **Start** → session phase entered
- Practice in-session (**mobile only**): answer → score → clock → summary (child authenticated)

### Unit/Integration (unchanged):

- Do not add Vitest coverage for layout; existing suites must stay green

### Manual Testing Steps:

1. `npx supabase start && npx supabase db reset`
2. `npx playwright install chromium`
3. `npm run test:e2e` — all pass
4. `npm run test:e2e -- --headed auth-mobile` — visual check picture grid on 390px
5. Stop Supabase → e2e skips with message (not hang)

## Performance Considerations

Single viewport for in-session layout; **two viewports for session Start** — keep total e2e under ~3 minutes with clock mock. Global setup `db reset` is the slow step; run once per Playwright invocation, not per test file.

## Migration Notes

No schema changes. Playwright is devDependency only — no production bundle impact. `.gitignore` may need `playwright-report/`, `test-results/` if not already covered.

## References

- Research: `context/changes/testing-mobile-smoke-single-viewport/research.md`
- Test plan Phase 3: `context/foundation/test-plan.md:72,127-129`
- Fixture constants: `tests/fixtures/constants.ts`
- Auth generic error: `src/pages/api/auth/signin.ts:15-18`
- Practice deferral: `context/changes/testing-practice-session-domain/deferrals.md:19-23`
- Phase 1 bootstrap: `context/changes/testing-bootstrap-auth-critical-path/plan.md`

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles.

### Phase 1: Playwright Bootstrap

#### Automated

- [x] 1.1 `npm run test:e2e -- --list` succeeds after Playwright install — 3e7d01c
- [x] 1.2 `npm run lint` passes — 3e7d01c
- [x] 1.3 `npm run test:unit` passes — 3e7d01c

#### Manual

- [x] 1.4 Global setup seeds `testa` when Supabase is running — 3e7d01c
- [x] 1.5 E2e skips with actionable message when Supabase is down — 3e7d01c

### Phase 2: Auth Mobile Smoke (Risk #1)

#### Automated

- [x] 2.1 `npm run test:e2e -- auth-mobile` passes with Supabase
- [x] 2.2 `npm run lint` passes

#### Manual

- [x] 2.3 Headed run — picture picker tappable; error banner visible on failed login

### Phase 3: Practice Session Start — Desktop + Mobile (Risk #2 primary)

#### Automated

- [x] 3.0 `practice-start` passes on **desktop-chromium** — seeded set, **Start** enabled, enters session — 40c5f2a
- [x] 3.1 `practice-start` passes on **mobile-chromium** — 40c5f2a
- [x] 3.2 `npm run lint` passes — 40c5f2a

#### Manual

- [x] 3.3 Headed desktop run — **Start** works; not blocked on empty picker — 40c5f2a
- [x] 3.4 Headed mobile run — same on 390px — 40c5f2a

### Phase 4: Practice Mobile In-Session Smoke (Risk #2 secondary)

#### Automated

- [x] 4.1 `npm run test:e2e -- practice-mobile` passes with Supabase (mobile only) — a6d9e41
- [x] 4.2 `npm run test:e2e` full suite passes — a6d9e41
- [x] 4.3 `npm run lint` passes — a6d9e41
- [x] 4.4 `npm run build` passes — a6d9e41

#### Manual

- [x] 4.5 Headed mobile run — no rocket clipping on 390px; summary without real 300s wait — a6d9e41

### Phase 5: Cookbook, Deferrals, and Test-Plan Sync

#### Automated

- [ ] 5.1 `npm run test:e2e` passes
- [ ] 5.2 `npm run test:run` passes
- [ ] 5.3 `npm run lint` passes

#### Manual

- [ ] 5.4 §6.3 cookbook standalone-readable
- [ ] 5.5 `deferrals.md` documents CI/axe/signup deferrals
