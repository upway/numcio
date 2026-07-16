---
date: 2026-07-14T10:58:00+02:00
researcher: Auto
git_commit: 1b224a639c427f82e41cba25e14793379713f40a
branch: main
repository: upway/numcio
topic: "Ground rollout Phase 3 — mobile smoke (single viewport) for risks #1 and #2"
tags: [research, testing, playwright, mobile, auth, practice]
status: complete
last_updated: 2026-07-14
last_updated_by: Auto
---

# Research: Mobile smoke (single viewport) — Phase 3 rollout

**Date**: 2026-07-14  
**Researcher**: Auto  
**Git Commit**: `1b224a639c427f82e41cba25e14793379713f40a`  
**Branch**: main  
**Repository**: upway/numcio

## Research Question

Ground rollout Phase 3 of `context/foundation/test-plan.md`.

**Risks to verify:**

- **#1** — Child can sign up and log in on a narrow viewport; invalid picture sequence returns the same generic error as wrong username (sign-in).
- **#2** — **Primary (desktop + mobile):** logged-in child can **start** a practice session — seeded catalog visible, **Start** enabled, session phase entered. **Secondary (mobile):** submit answers, see rocket progress, reach summary.

**Risk response guidance to verify:**

- **#1**: Prove signup/login usable on narrow viewport + sign-in error parity in the browser; challenge "desktop manual test implies mobile works"; avoid desktop-only snapshot.
- **#2**: **First** prove seeded catalog → enabled **Start** → session phase on **desktop and mobile** Chromium (DB/SSR path — viewport-agnostic). **Then** mobile-only answer → rocket → summary; avoid full browser matrix.

**Hot-spot directories (likelihood evidence, not anchors):** `src/components/auth`, `src/components/practice`.

## Summary

Phases 1–2 shipped a complete **Vitest** foundation (unit + API integration) but **no browser/e2e layer**. Playwright is not installed; §6.3 cookbook is still TBD. Phase 3 is net-new browser smoke on top of existing fixtures.

**Risk #1 — partially protected at API, unproven in browser:**

- Sign-in API already returns byte-identical `GENERIC_ERROR` for unknown username vs wrong picture password (`signin.test.ts:53-77`, oracle in `tests/fixtures/constants.ts:27`).
- Sign-up returns a **distinct** message for invalid picture combo (`signup.ts:63-64`) — test-plan wording targets **login** parity only.
- Auth UI lives at `/auth/signin` and `/auth/signup` with 44px picture-picker targets but ~36px submit button; no responsive layout beyond `max-w-md` card.
- Browser smoke must prove picture picking, form POST, redirect error display, and touch usability at one narrow viewport.

**Risk #2 — session start unproven in browser on desktop or mobile (highest priority), in-session logic protected:**

- **Top failure:** Child logged in but **cannot start** on **any** browser — `/practice` SSR loads catalog from Supabase; empty/unreachable DB → empty picker or disabled **Start** on desktop and mobile alike (`practice.astro`, `PracticeApp.tsx`).
- Streak, scoring, timer, guest ephemerality covered by `src/lib/practice/*.test.ts` and `complete.test.ts`.
- No React/component/e2e tests for `PracticeApp`, `RocketTimer`, or `AnswerInput`.
- Session duration is **300s** — reaching summary in smoke requires Playwright clock mocking, not real-time wait.
- Rocket progress bar is `aria-hidden`; streak reward uses `role="status"`. No `data-testid` attributes under practice components.
- Practice page needs seeded catalog (local Supabase) for picker → session flow.

**Cheapest useful layer confirmed:** Single-viewport Chromium mobile emulation (one device profile, e.g. iPhone 13 / 390×844). Not a browser matrix. Reuse fixture constants (`testa` credentials) for browser login; reuse `setupIntegration` seeding via Playwright globalSetup or pre-test hook.

**Response-guidance corrections:** None required — API parity for #1 matches test-plan; #2 cheapest layer (unit + one smoke) already reflected in prior phases. Phase 3 adds the missing smoke half.

## Detailed Findings

### Existing test infrastructure

| Layer                | Status            | Reference                                                          |
| -------------------- | ----------------- | ------------------------------------------------------------------ |
| Vitest               | Shipped           | `vitest.config.ts`, `package.json:15-18`                           |
| Integration fixtures | Shipped           | `tests/setup/integration.ts`, `tests/fixtures/constants.ts`        |
| Playwright           | **Not installed** | No dep, config, or e2e script in `package.json`                    |
| CI tests             | **Not wired**     | `.github/workflows/ci.yml` — lint + build only; Phase 4 adds gates |

### Risk #1 — Auth mobile surfaces

**Routes and components:**

- `/auth/signin` — `src/pages/auth/signin.astro` → `ChildSignInForm` (`client:load`)
- `/auth/signup` — `src/pages/auth/signup.astro` → `ChildSignUpForm` (`client:load`)
- Picture picker: `PicturePasswordPicker` → `ImagePickerGrid` with `min-h-[44px]` buttons (`ImagePickerGrid.tsx:49`)
- Submit button: full-width but `h-9` (~36px) via shadcn `Button` — below 44px target

**API error shapes (sign-in):**

```15:18:src/pages/api/auth/signin.ts
const GENERIC_ERROR = "Hmm, that didn't work. Try again.";

function redirectError(context: Parameters<APIRoute>[0], message: string) {
  return context.redirect(`/auth/signin?error=${encodeURIComponent(message)}`);
```

- Unknown username → `GENERIC_ERROR` (`signin.ts:44-45`)
- Wrong picture password → `GENERIC_ERROR` (`signin.ts:48-50`)
- Errors render via `ServerError` after redirect (`ChildSignInForm.tsx:74`)

**Client-side validation (blocks server before POST):**

- Incomplete pictures: `"Pick your three pictures."` (sign-in) / `"Pick one picture from each row."` (sign-up)
- Smoke must complete picture selection to exercise server-side generic error path

**Existing tests (API only):**

- `src/pages/api/auth/signin.test.ts:53-77` — byte-identical parity assertion
- No UI/component tests for auth forms

### Risk #2 — Practice mobile surfaces

**Route:** `src/pages/practice.astro` — public, `PracticeApp` with `client:only="react"`.

**Phase machine** (`PracticeApp.tsx`):

- `picker` → `session` (Start) → `summary` (timer expiry via `finishSession`)

**Mobile-relevant layout:**

- Card padding `p-8` at all widths (`practice.astro:57`)
- Answer input: `inputMode="numeric"`, `max-w-xs`, `text-3xl` (`AnswerInput.tsx:25-35`)
- Check button: `min-h-12` (`AnswerInput.tsx:45`)
- Start button: `size="lg"` (`h-10`) — smaller than Check
- Rocket timer: `overflow-visible` on animated path — narrow-viewport overflow risk (`RocketTimer.tsx:69`)

**Selectors for smoke (no test IDs):**

| Step          | Locator                                               |
| ------------- | ----------------------------------------------------- |
| Answer        | `getByLabel('Your answer')`                           |
| Check         | `getByRole('button', { name: 'Check' })`              |
| Start         | `getByRole('button', { name: 'Start' })`              |
| Summary       | `getByRole('heading', { name: 'Session complete!' })` |
| Sign-in error | `getByText(GENERIC_ERROR)`                            |

**Timer / summary blocker:**

- `SESSION_DURATION_SECONDS = 300` (`src/lib/practice/constants.ts:1`)
- Smoke must use Playwright `clock` API or equivalent to fast-forward to expiry

### Prior phase deferrals (Phase 3 scope)

From `context/changes/testing-practice-session-domain/deferrals.md:19-23`:

> No Playwright/viewport tests for `/practice` on narrow portrait layouts. Deferred to test-plan Phase 3.

From `context/changes/testing-bootstrap-auth-critical-path/plan.md:34` — mobile viewport smoke explicitly out of Phase 1 scope.

### Cheapest test layer recommendation

| Risk                | Already covered    | Phase 3 adds                                                                       |
| ------------------- | ------------------ | ---------------------------------------------------------------------------------- |
| #1 API error parity | Integration tests  | Browser: signup + login + visible generic error for wrong password vs unknown user |
| #1 mobile layout    | Nothing            | One viewport: picture grid tappable, error banner visible                          |
| #2 domain logic     | Unit + integration | —                                                                                  |
| #2 session start    | Nothing            | **Desktop + mobile:** seeded catalog visible; **Start** enabled; click → session phase (primary #2 oracle) |
| #2 in-session flow  | Nothing            | **Mobile only:** answer → score → clock → summary + rocket bar visible (secondary)                         |

**Anti-patterns to avoid:**

- Re-asserting API redirect errors already in Vitest (implementation mirror)
- Full browser/device matrix
- Real 300s wait for session expiry
- Adding `data-testid` everywhere — prefer role/label selectors first; add test IDs only if brittleness blocks smoke

### Environment / orchestration

- Authenticated practice smoke needs browser login with seeded `testa` user (`CHILD_A_USERNAME`, `CHILD_A_PICTURES` in `tests/fixtures/constants.ts`)
- `signInChild()` in `tests/setup/integration.ts` is Container-based — Playwright needs parallel **browser form login** using same constants
- Local Supabase required (`tests/helpers/require-supabase.ts` guard)
- `webServer` should run `astro dev` with `.env.test` vars

## Code References

- `src/pages/api/auth/signin.ts:15-18,44-50` — generic error constant and parity paths
- `src/pages/api/auth/signin.test.ts:53-77` — API parity oracle
- `tests/fixtures/constants.ts:1-27` — fixture credentials and `GENERIC_ERROR`
- `src/components/auth/ImagePickerGrid.tsx:49` — 44px touch targets
- `src/pages/auth/signin.astro:23-31` — mobile-friendly card shell
- `src/pages/practice.astro:53-70` — practice route
- `src/components/practice/PracticeApp.tsx:20,118-184,204-328` — phase machine
- `src/components/practice/AnswerInput.tsx:23-47` — numeric input + Check button
- `src/components/practice/RocketTimer.tsx:29-78` — rocket progress (aria-hidden)
- `src/lib/practice/constants.ts:1` — 300s session duration
- `context/changes/testing-practice-session-domain/deferrals.md:19-23` — mobile deferral
- `context/foundation/test-plan.md:54-55,72,86,127-129` — Phase 3 intent and stack notes

## Architecture Insights

1. **Two-layer protection model** — Phases 1–2 protect business logic and API contracts; Phase 3 is the first layout/interaction safety net. Do not duplicate API assertions in e2e.
2. **Form-based auth** — Auth uses POST + redirect, not JSON APIs. Playwright fills forms and follows redirects; error parity is **visible text**, not response body parsing.
3. **Sign-up vs sign-in error policy differs** — Sign-up intentionally exposes distinct errors (username taken, invalid pictures). Phase 3 smoke for #1 should focus sign-in parity and signup **happy path** on narrow viewport.
4. **Clock dependency for practice summary** — Without timer mock, risk #2 smoke cannot reach summary affordably. Plan must include clock install in the practice spec.
5. **Fixture reuse boundary** — Share constants and seed orchestration; do not import Container helpers into browser tests directly.

## Historical Context (from prior changes)

- `context/changes/testing-bootstrap-auth-critical-path/research.md` — documented auth API anchors and deferred mobile UI to Phase 3
- `context/changes/testing-bootstrap-auth-critical-path/plan.md:34` — Playwright out of Phase 1 scope
- `context/changes/testing-practice-session-domain/plan.md:34` — Playwright out of Phase 2 scope
- `context/changes/testing-practice-session-domain/deferrals.md` — explicit mobile smoke deferral
- `context/foundation/test-plan.md:139-151` — Phase 2 cookbook shipped; §6.3 e2e TBD

## Related Research

- `context/changes/testing-bootstrap-auth-critical-path/research.md` — auth API and validation anchors
- `context/changes/testing-practice-session-domain/research.md` — practice domain and layout notes

## Open Questions

1. **Viewport profile** — Recommend iPhone 13 (`390×844`) or Pixel 5; no prior change locked a device. Plan should pick one and document in Playwright config.
2. **Signup smoke scope** — Full signup creates a new user each run; prefer login + optional one-time signup with unique username generator, or skip signup if login + error parity suffices for #1.
3. **Guest vs child practice path** — Guest path avoids auth but skips `complete` API; child path needs browser login + DB seed. Plan should pick child path for fuller risk #2 signal.
4. **Rocket assertion strategy** — Progress bar has no accessible name; options: DOM width/style check, wait for Lottie/SVG fallback, or assert container visibility only.
5. **axe-core timing** — Optional post-smoke touch-target audit (`test-plan.md:87`); defer unless smoke misses obvious gaps.
