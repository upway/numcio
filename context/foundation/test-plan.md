# Test Plan

> Phased test rollout for this project. Strategy is frozen at the top
> (§1–§5); cookbook patterns at the bottom (§6) fill in as phases ship.
> Read before writing any new test.
>
> Refresh: re-run `/10x-test-plan --refresh` when stale (see §8).
>
> Last updated: 2026-07-29

## 1. Strategy

Tests follow three non-negotiable principles for this project:

1. **Cost × signal.** The cheapest test that gives a real signal for the
  risk wins. Do not promote to e2e because e2e "feels safer." Do not put a
   vision model on top of a deterministic visual diff that already catches
   the regression.
2. **User concerns are first-class evidence.** Risks anchored in "the
  team is worried about X, and the failure would surface somewhere in
   " carry the same weight as PRD lines or hot-spot data.
3. **Risks are scenarios, not code locations.** This plan documents _what
  could fail_ and *why we believe it's likely* — drawn from documents,
   interview, and codebase *signal* (churn, structure, test base). It does
   NOT claim to know which line owns the failure. That knowledge is
   produced by `/10x-research` during each rollout phase. If the plan and
   research disagree about where the failure lives, research is the
   ground truth.

Hot-spot scope used for likelihood weighting: `src/`, `supabase/migrations/`.

## 2. Risk Map

The top failure scenarios this project must protect against, ordered by
risk = impact × likelihood. Risks are failure scenarios in user / business
terms, not test names. The Source column cites the *evidence that surfaced
this risk* — never a specific file as "where the failure lives" (that is
research's job, see §1 principle #3).


| #   | Risk (failure scenario)                                                                                                                                                                                                                                    | Impact | Likelihood | Source (evidence — not anchor)                                                                                                                                             |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ | ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Child cannot sign up or log in on a phone or tablet — layout breaks, touch targets too small, or picture-password flow fails without a clear error                                                                                                         | High   | High       | PRD NFR (touch-friendly, ages 7–9); interview Q1, Q3; hot-spot dir `src/components/auth` (13 commits/30d)                                                                  |
| 2   | **Child cannot start or finish a timed practice session** — catalog fails to load (e.g. no DB connection), **Start** stays disabled or picker empty on **any** browser/viewport; or answer input, timer, and summary break once in session (mobile layout) | High   | High       | PRD US-01, FR-005–008; interview Q1; hot-spot dir `src/components/practice` (23 commits/30d); user concern: session start blocked before any answers — not mobile-specific |
| 3   | Logged-in child completes a session but results attach to another account or are readable cross-user (authentication without authorization)                                                                                                                | High   | Medium     | PRD access control; abuse lens (IDOR); hot-spot dir `src/pages/api` (7 commits/30d); archive S-01 plan (RLS reliance)                                                      |
| 4   | Streak reward fires at wrong threshold, never fires, or session score/duration saved incorrectly on timer expiry                                                                                                                                           | High   | Medium     | PRD business logic (3-in-a-row); roadmap north star S-02; hot-spot dir `src/components/practice`                                                                           |
| 5   | Guest session data persists when it should stay ephemeral, or guest-to-signup offer loses in-session progress                                                                                                                                              | High   | Medium     | PRD US-02, FR-009/010; roadmap S-03 ready                                                                                                                                  |
| 6   | Change promoted test-to-prod breaks auth or DB access — env or schema mismatch surfaces only after deploy                                                                                                                                                  | High   | Medium     | interview Q3; tech-stack (Cloudflare + Supabase); CI lint+build only today                                                                                                 |
| 7   | Picture-password login brute-forced or username enumerated via distinguishable error responses                                                                                                                                                             | Medium | Medium     | abuse lens; archive S-01 plan (rate-limiting deferred)                                                                                                                     |




### Risk Response Guidance


| Risk | What would prove protection                                                                                                                                                                                                                               | Must challenge                                                                         | Context `/10x-research` must ground                                                                 | Likely cheapest layer                                                                                                      | Anti-pattern to avoid                                                                          |
| ---- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| #1   | Child can complete signup and login on a narrow viewport; invalid picture sequence returns the same generic error as wrong username                                                                                                                       | Desktop manual test implies mobile works                                               | Auth API routes, validation schema, mobile layout breakpoints                                       | API integration + one mobile viewport smoke (not browser matrix)                                                           | Desktop-only signup page snapshot                                                              |
| #2   | **First (all browsers):** logged-in child sees seeded practice set with enabled **Start** and enters session on **desktop and mobile** Chromium (DB-backed catalog loaded). **Then (mobile):** can submit answers, see rocket progress, and reach summary | Vitest logic green implies Start works; desktop manual pass implies mobile Start works | Practice page SSR catalog load, picker → session transition, session state machine, timer behaviour | Unit tests on session hook logic + one **practice-start** e2e on desktop **and** mobile + one mobile-only in-session smoke | Full Playwright matrix; mobile-only session start; skipping Start and jumping to timer/summary |
| #3   | Child A cannot POST session completion for child B; API rejects or RLS blocks cross-user insert                                                                                                                                                           | Middleware auth check implies row-level ownership                                      | Complete-session API, RLS policies, session cookie shape                                            | Integration test with two fixture users                                                                                    | Mock Supabase so RLS never runs                                                                |
| #4   | Exactly 3 consecutive correct answers trigger reward once; timer expiry persists score ≥ 0 and duration ≥ 1s                                                                                                                                              | Streak counter UI matches logic                                                        | Streak threshold constant, wrong-answer reset, timer expiry path                                    | Unit tests on streak/scoring pure functions                                                                                | Assert reward component CSS class without testing count logic                                  |
| #5   | Guest session leaves no DB row; signup prompt does not require prior persisted guest id                                                                                                                                                                   | Guest flag in URL is enough                                                            | Guest vs auth routing, complete API when unauthenticated                                            | Integration: guest complete returns ephemeral; no insert                                                                   | Test guest flow only in browser without API assertion                                          |
| #6   | Build and test pass in CI; required env vars documented; migration/schema assumptions explicit                                                                                                                                                            | Local Supabase equals prod schema                                                      | CI secrets, deploy plan, migration state                                                            | CI job running vitest + build; config smoke script                                                                         | E2e against real prod                                                                          |
| #7   | Repeated failed logins do not leak whether username exists; no unbounded tries without throttle plan                                                                                                                                                      | Generic error message is enough                                                        | Error response shapes, any rate limit                                                               | API contract test on error body sameness                                                                                   | Security theatre test with no assertion on response parity                                     |




## 3. Phased Rollout

Each row is a discrete rollout phase that will open its own change folder
via `/10x-new`. Status moves left-to-right through the values below; the
orchestrator updates Status as artifacts appear on disk.


| #   | Phase name                     | Goal (one line)                                                                                               | Risks covered | Test types                                                             | Status      | Change folder                                         |
| --- | ------------------------------ | ------------------------------------------------------------------------------------------------------------- | ------------- | ---------------------------------------------------------------------- | ----------- | ----------------------------------------------------- |
| 1   | Bootstrap + auth critical path | Wire Vitest; protect signup/login API, validation, and cross-user session ownership                           | #1, #3, #7    | runner setup, unit, API integration                                    | complete    | context/changes/testing-bootstrap-auth-critical-path/ |
| 2   | Practice session domain        | Protect streak, scoring, timer expiry, and session complete API                                               | #2, #4, #5    | unit, API integration                                                  | complete    | context/changes/testing-practice-session-domain/      |
| 3   | Mobile smoke (single viewport) | Prove child can **start** practice on desktop **and** mobile browser; complete in-session flow on mobile only | #1, #2        | e2e smoke (desktop + mobile Chromium for Start; mobile for in-session) | complete    | context/changes/testing-mobile-smoke-single-viewport/ |
| 4   | CI quality gates               | Run tests on every PR; document env parity for test-to-prod promotion                                         | #6            | CI workflow, config smoke                                              | complete    | context/changes/testing-ci-quality-gates/             |




## 4. Stack

The classic test base for this project. AI-native tools (if any) carry a
`checked:` date so future readers can see which lines need re-verification.
Recommendations in this section must be grounded in local manifests/configs
plus the MCP/tools actually exposed in the current session.


| Layer              | Tool       | Version | Notes                                                                                                                                                   |
| ------------------ | ---------- | ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| unit + integration | Vitest     | TBD     | colocated unit + API integration; Astro `getViteConfig()` per official docs                                                                             |
| API mocking        | MSW        | TBD     | mock at HTTP edge only when needed                                                                                                                      |
| e2e                | Playwright | ^1.61.1 | Chromium on **desktop (1280×720) + mobile (iPhone 13)** for session **Start**; mobile only for auth + in-session layout smoke. Not a browser matrix.    |
| accessibility      | axe-core   | TBD     | optional — see `testing-mobile-smoke-single-viewport/deferrals.md`                                                                                      |
| AI-native          | none       | n/a     | not justified under cost × signal for this rollout                                                                                                      |


**Stack grounding tools (current session):**

- Docs: Context7 (`/withastro/docs`, `/vitest-dev/vitest`) — Astro Vitest setup via `getViteConfig()`, Container API for endpoint tests; checked: 2026-07-12
- Search: not available in current session — no Exa.ai MCP exposed
- Runtime/browser: Playwright MCP not in current session — Phase 3 may add Playwright as devDependency; not used for browser matrix
- Provider/platform: Cloudflare docs MCP ready; GitHub Actions CI present (lint+build only); checked: 2026-07-12



## 5. Quality Gates

The full set of gates that must pass before a change reaches production.
"Required for §3 Phase N" means the gate is enforced once that rollout
phase lands; before that, the gate is `planned`.


| Gate                        | Where                | Required?                                      | Catches                                                                         |
| --------------------------- | -------------------- | ---------------------------------------------- | ------------------------------------------------------------------------------- |
| lint + typecheck            | local + CI           | required                                       | syntactic / type drift                                                          |
| unit + integration          | local + CI           | required                                       | logic regressions in auth and practice domain; RLS/API against local Supabase   |
| config smoke                | local + CI           | required                                       | env doc / migration allowlist drift before test-to-prod                         |
| e2e on critical flows       | local (CI deferred)  | required locally after §3 Phase 3; CI deferred | blocked practice **Start** (desktop + mobile) and broken mobile in-session path |
| post-edit hook              | local (agent loop)   | not planned                                    | —                                                                               |
| visual diff (deterministic) | CI on PR             | not planned                                    | animation quality is manual review + bundle check                               |
| multimodal visual review    | CI on PR             | not planned                                    | —                                                                               |
| pre-prod smoke              | between merge + prod | light gate after §3 Phase 4                    | env/schema checklist via config smoke + deploy-plan; **not** e2e against prod   |




## 6. Cookbook Patterns

How to add new tests in this project. Each sub-section is filled in once
the relevant rollout phase ships; before that, the sub-section reads
"TBD — see §3 Phase N."

### 6.1 Adding a unit test

Colocated under `src/lib/**/*.test.ts` (validators, pure helpers). No database required — run with `npm run test:unit`. **CI runs this on every PR.**

### 6.2 Adding an integration test

API route tests live under `src/pages/api/**/*.test.ts`; shared fixtures and helpers in `tests/fixtures/` and `tests/helpers/`. Integration requires local Supabase — see `context/changes/testing-bootstrap-auth-critical-path/deferrals.md`.

**Local:** `npx supabase start` then `npm run test:integration`. Suites use `describe.skipIf(!supabaseUp)` when Supabase is down.

**CI:** `.github/workflows/ci.yml` runs `npx supabase start` then `test:integration`. `tests/integration-ci-guard.test.ts` **fails** (does not skip) when `CI=true` and Supabase is unreachable — prevents fake-green PRs. Helpers refuse remote URLs; do not point integration at hosted/prod Supabase.

### 6.3 Adding an e2e test

Shipped in `context/changes/testing-mobile-smoke-single-viewport/`. Command: **`npm run test:e2e`**.

**CI membership:** Deferred — e2e stays **local**. See `context/changes/testing-ci-quality-gates/deferrals.md`. Do not run e2e against real prod.

**Viewports (Playwright projects):**

| Project             | Viewport                         | Specs                                                                 |
| ------------------- | -------------------------------- | --------------------------------------------------------------------- |
| `desktop-chromium`  | 1280×720                         | `practice-start` (and shared bootstrap); not auth/in-session layout   |
| `mobile-chromium`   | iPhone 13 (390×844) via Chromium | all e2e: `auth-mobile`, `practice-start`, `practice-mobile`           |

**Specs and risks:**

- `tests/e2e/auth-mobile.spec.ts` — risk #1; **mobile only** (sign-in + visible `GENERIC_ERROR` parity).
- `tests/e2e/practice-start.spec.ts` — risk #2 **primary**; **desktop + mobile** (seeded catalog, enabled **Start**, enters session).
- `tests/e2e/practice-mobile.spec.ts` — risk #2 **secondary**; **mobile only** (answer → score/rocket → clock → summary).

Config: `playwright.config.ts`. Helpers: `tests/e2e/helpers/` (`auth.ts`, `practice-start.ts`, `clock.ts`). Seed exemplar: `tests/e2e/seed.spec.ts`. Deferrals: `context/changes/testing-mobile-smoke-single-viewport/deferrals.md`.

**Prerequisite — local Supabase** (Docker). Without it, global setup skips the suite with an actionable message (not a hang).

**Local run:**

1. `npm run test:e2e:supabase` — `supabase start` + `db reset` (or `npx supabase start && npx supabase db reset`).
2. `npm run test:e2e:browsers` — one-time Chromium install (`npx playwright install chromium`).
3. `npm run test:e2e` — seeds fixtures (`tests/scripts/seed-playwright-database.mjs`), starts `astro dev` unless `E2E_EXTERNAL_DEV=1`, runs `tests/e2e/*.spec.ts`.

**Env:** `.env.test` (and optional `.env.test.local`) — same four Supabase vars as integration tests.

**First run is slow:** global setup `db reset` (~30–60s); first hit to `/auth/signin` cold-compiles Astro (~30–120s). Later tests are much faster.

**Recommended flow (Windows — avoids ~5 min Playwright `webServer` teardown hang):**

```text
# Terminal 1
npm run dev

# Terminal 2
npm run test:e2e:seed
npm run test:e2e:auth-mobile:fast
# or: npm run test:e2e:practice-start:fast
# or: node tests/scripts/playwright-run.mjs --skip-seed --external-dev practice-mobile
```

`:fast` / `--skip-seed --external-dev` skip re-seeding and expect an already-running dev server.

**Patterns when adding a spec:**

1. Copy structure from `tests/e2e/seed.spec.ts` / an existing smoke (one risk per file; `getByRole` / labels).
2. Reuse `signInViaBrowser` from `tests/e2e/helpers/auth.ts` — authenticate without driving signup UI.
3. For practice start, reuse `assertCanStartPracticeSession` / `assertPracticePickerReady` from `practice-start.ts`.
4. For session expiry, install `page.clock` **after** sign-in (fake clock breaks auth hydration), then `advancePracticeSessionToExpiry` — never wait real 300s.
5. Gate mobile-only specs with `test.skip(project.name !== "mobile-chromium", ...)`.
6. Assert **visible DOM** oracles (`GENERIC_ERROR` from `tests/fixtures/constants.ts`, **Session complete!** heading). Do **not** re-parse API redirect bodies already covered in Vitest.

**Anti-pattern:** Duplicating API integration assertions in the browser layer.

### 6.4 Adding a test for a new API endpoint

TBD — see §3 Phase 1. Pattern: integration via Astro Container API or direct handler test; assert response shape and side-effects; mock external HTTP edge only.

### 6.5 Adding a test for auth or access-control change

TBD — see §3 Phase 1. Pattern: picture-password signup/login denial/regression; cross-user session insert blocked.

### 6.6 Practice session domain (Phase 2 rollout)

Shipped in `context/changes/testing-practice-session-domain/`. Protects risks #2, #4, #5.

**Unit tests** — colocated under `src/lib/practice/*.test.ts` (`scoring`, `session-duration`, `streak-reward`, `rocket-phases`, `guest-session`). Run with `npm run test:unit`. Pure helpers are extracted from hooks/orchestration (`usePracticeSession`, `PracticeApp`) so logic is testable without React or `@testing-library/react`.

**Extraction pattern** — move streak/scoring, duration clamp, reward eligibility, and guest-vs-child persistence into `src/lib/practice/`; hooks and components delegate to these functions. Oracles come from test-plan risk response guidance (e.g. third consecutive correct triggers reward once; duration floor is 1 second), not from re-reading implementation literals alone.

**Integration tests** — extend `src/pages/api/practice/complete.test.ts` via existing `setupIntegration` + `signInChild` fixtures. Guest ephemerality: count `practice_sessions` via admin client before/after unauthenticated POST; expect 401 and unchanged row count (not just status check). Validation edges: `score: 0` + `duration_seconds: 1` accepted; `duration_seconds: 0` rejected.

**Guest client contracts** — `guest-session.ts` encodes `shouldCallCompleteApi`, `buildEphemeralSession`, and `GUEST_SIGNUP_HREF`; unit-tested without browser.

**Deferrals** — reward-during-wrong-answer UI and `StreakReward` copy drift: see `context/changes/testing-practice-session-domain/deferrals.md`. Mobile viewport smoke shipped in §6.3 / `testing-mobile-smoke-single-viewport`.

### 6.7 CI quality gates + config smoke (Phase 4)

Shipped in `context/changes/testing-ci-quality-gates/`. Protects risk #6 (env/schema mismatch on test-to-prod).

**PR workflow** (`.github/workflows/ci.yml`): `astro sync` → lint → `test:config-smoke` → `test:unit` → `npx supabase start` → `test:integration` → build (`SUPABASE_URL` / `SUPABASE_KEY` secrets for build only).

**Config smoke** — `npm run test:config-smoke` (`scripts/config-smoke.mjs`). Zero network to prod. Asserts:

1. `.env.example` and `astro.config.mjs` list all four secrets (`SUPABASE_URL`, `SUPABASE_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `AUTH_PEPPER`).
2. `supabase/migrations/` matches the **allowlist** in the script (exact set). Adding a migration? Update `EXPECTED_MIGRATIONS` in the same PR.
3. `supabase/seed.sql` exists; `context/deployment/deploy-plan.md` documents four secrets and hosted migration apply (`db push`) before Worker promote.

**Pre-prod light gate:** run config smoke + follow deploy-plan secrets/migration checkboxes. Not e2e against prod. E2e CI deferred — see change deferrals.

**Env parity docs:** `context/deployment/deploy-plan.md` secrets matrix; README Supabase section.

## 7. What We Deliberately Don't Test

Exclusions agreed during the rollout (Phase 2 interview, Q5). Future
contributors should respect these unless the underlying assumption changes.

- **Full cross-browser e2e matrix** — too slow for solo after-hours MVP; one mobile viewport smoke is enough. Re-evaluate if user base expands beyond modern Chromium/Safari. (Source: Phase 2 interview Q5.)
- **Frame-by-frame animation quality** — subjective child-facing motion bar; manual review and bundle-size gate beat automated vision tests. Re-evaluate if animation regressions ship repeatedly. (Source: Phase 2 interview Q2.)
- **Picture-password account recovery** — product gap by design (PRD non-goals); no recovery flow exists to regression-test. Re-evaluate if recovery is added to PRD. (Source: Phase 2 interview Q1, PRD non-goals.)
- **Generated TypeScript types from Supabase** — generator is the oracle; do not mirror generated types in assertions. Re-evaluate if hand-edited types diverge from generator output.



## 8. Freshness Ledger

- Strategy (§1–§5) last reviewed: 2026-07-29
- Stack versions last verified: 2026-07-16 (Playwright ^1.61.1)
- AI-native tool references last verified: 2026-07-12
- CI gates last verified: 2026-07-29 (Phase 4 — vitest + config smoke; e2e local-only)

Refresh (`/10x-test-plan --refresh`) when:

- a new top-3 risk surfaces from the roadmap or archive,
- a recommended tool's `checked:` date is older than three months,
- the project's tech stack changes (new framework, new test runner),
- §7 negative-space no longer matches what the team believes.

