# Bootstrap + Auth Critical Path Test Rollout — Implementation Plan

## Overview

Bootstrap Vitest for this Astro 6 SSR app and protect test-plan risks **#1** (auth validation/API contracts), **#3** (cross-user session ownership), and **#7** (sign-in error parity + throttle documentation). Phase 1 is greenfield — no test runner, scripts, or test files exist today. Integration tests run **locally only** against real Supabase with RLS; CI gates arrive in test-plan Phase 4.

## Current State Analysis

- `package.json` has no `test` script and no Vitest devDependency; CI runs `astro sync`, lint, and build only (`.github/workflows/ci.yml:19-24`).
- Auth APIs return **302 redirects** with `?error=` query params, not JSON (`src/pages/api/auth/signin.ts:15-18`, `signup.ts:15-16`).
- Session ownership is enforced by API hardcoding `child_id: user.id` plus RLS `practice_sessions_insert_own` — middleware only resolves identity (`src/middleware.ts:4-16`, `complete.ts:56-65`).
- `supabase/seed.sql` seeds catalog data only (18 images, 6 avatars, 1 practice set); no `auth.users` or `child_profiles` rows.
- Sign-in returns the same generic error for unknown username and wrong picture password (#7). Sign-up intentionally reveals taken usernames (`signup.ts:67-73`). No rate limiting exists. Timing side channel (bcrypt only on existing users) was deferred in S-01.

## Desired End State

Developers can run `npm run test:run` locally and get:

1. **Unit tests** for auth validators and `child-auth` helpers — no DB required.
2. **Integration tests** (local Supabase running) that assert sign-in error parity, signup validation redirects, session-complete 401, and RLS blocks cross-user `practice_sessions` inserts.
3. **Documented deferrals** for rate limiting and timing enumeration in the change folder.
4. **Cookbook stubs** in `context/foundation/test-plan.md` §6 filled enough to guide Phase 2 contributors.

### Key Discoveries:

- Vitest must use `environment: 'node'` with Astro 6 Container API (`experimental_AstroContainer`, `routeType: 'endpoint'`).
- `setGetEnv()` in `vitest.setup.ts` must run before any `astro:env/server` import; all four env vars required for integration (`astro.config.mjs:46-49`).
- bcryptjs needs the same SSR `exclude` + `noExternal` mirror as `astro.config.mjs:37-40` if inherited config fails.
- Practice set fixture UUID: `a0000000-0000-4000-8000-000000000001` (`supabase/seed.sql:45`).
- Do **not** mock Supabase for RLS tests — explicit anti-pattern in `context/foundation/test-plan.md`.

## What We're NOT Doing

- Mobile viewport smoke tests (test-plan Phase 3).
- CI test job or Supabase Docker service (test-plan Phase 4).
- Playwright or browser-based auth UI tests.
- Fixing sign-up username enumeration (accepted MVP risk; #7 scoped to sign-in only).
- Implementing rate limiting or timing side-channel fix (document deferral only).
- MSW mocking of Supabase (external HTTP edge only, when needed later).
- Updating `test-plan.md` §6 cookbook in full (minimal note only; full refresh is `/10x-test-plan --refresh` after ship).

## Implementation Approach

Four incremental phases: bootstrap runner → unit tests (no DB) → fixture helpers → API integration (local Supabase). Unit tests gate quickly in any environment; integration tests are tagged or path-scoped so they only run when local Supabase is available. Fixture children are seeded via a TypeScript admin helper reusing `child-auth.ts` hashing — not SQL — to stay aligned with production auth.

## Critical Implementation Details

**Redirect-based auth assertions:** Integration tests for `signin.ts` and `signup.ts` must read the `Location` header and decode the `error` query param. Do not assert response bodies — handlers return 302, not JSON.

**Fixture lifecycle:** `beforeAll` (or `globalSetup`) runs `npx supabase db reset` then seeds children A/B via admin client. Tests that need cookies sign in through the signin route or `signInWithPassword` on an SSR client. Unauthenticated `complete.ts` tests skip fixture setup.

## Phase 1: Test Runner Bootstrap

### Overview

Install Vitest, wire Astro `getViteConfig()`, env bootstrap for `astro:env/server`, and add npm scripts. Land one trivial passing test to prove the runner works.

### Changes Required:

#### 1. Dependencies and scripts

**File**: `package.json`

**Intent**: Add Vitest as a devDependency and expose `test`, `test:run`, `test:unit`, and `test:integration` scripts so agents and humans have a single entry point.

**Contract**: New devDependency `vitest` (3.x compatible with Vite 7 override). Scripts: `test` → `vitest`; `test:run` → `astro sync && vitest run`; `test:unit` → `vitest run src/lib`; `test:integration` → `vitest run src/pages/api`.

#### 2. Vitest configuration

**File**: `vitest.config.ts` (new)

**Intent**: Reuse Astro's Vite config so `@/` alias, env schema, and integrations resolve identically to production builds.

**Contract**: `getViteConfig()` export with `test.environment: 'node'`, `test.setupFiles: ['./vitest.setup.ts']`, `test.include: ['src/**/*.test.ts', 'tests/**/*.test.ts']`. If bcrypt fails to load, merge `ssr.optimizeDeps.exclude: ['bcryptjs']` and `ssr.noExternal: ['bcryptjs']` matching `astro.config.mjs`.

#### 3. Env bootstrap

**File**: `vitest.setup.ts` (new)

**Intent**: Wire Astro's secret resolver so modules importing `astro:env/server` receive values from `.env.test` / process env during tests.

**Contract**: Call `setGetEnv` from `astro/env/setup` before test modules load, using `loadEnv` from Vite with mode `test`.

**Addendum (impl-review Phase 1)**: Shipped with a custom `parseEnvFile()` in `vitest.setup.ts` instead of Vite `loadEnv` — importing `vite` breaks Vitest SSR prebundle; behavior is equivalent for `.env.test` / `.env.test.local`.

#### 4. Test environment file

**File**: `.env.test` (new, committed with local Supabase placeholder keys) and `.env.test.local` (gitignored override)

**Intent**: Document the four required vars for integration tests without requiring every developer to hand-copy from `supabase status`.

**Contract**: Keys `SUPABASE_URL`, `SUPABASE_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `AUTH_PEPPER` (≥ 32 chars). Values point at `http://127.0.0.1:54321` defaults; comment instructs `npx supabase status -o env`.

#### 5. Gitignore

**File**: `.gitignore`

**Intent**: Keep per-developer secret overrides out of git.

**Contract**: Add `.env.test.local`.

#### 6. Smoke test

**File**: `src/lib/validators/child-auth.test.ts` (stub with one passing assertion)

**Intent**: Prove the runner, alias, and Zod import path work before writing full test suites.

**Contract**: At least one `describe` block importing `usernameSchema` and asserting a valid/invalid case.

### Success Criteria:

#### Automated Verification:

- `npm run test:run` exits 0 with at least one passing test
- `npm run lint` passes
- `npx astro sync` succeeds (already in `test:run`)

#### Manual Verification:

- `vitest.config.ts` inherits `@/` path alias without extra manual alias config
- `.env.test` documents all four env vars with comments linking to `supabase status`

**Implementation Note**: After completing this phase and all automated verification passes, pause here for manual confirmation from the human that the manual testing was successful before proceeding to the next phase.

---

## Phase 2: Unit Tests (Tier A)

### Overview

Protect auth validation schemas and pure `child-auth` helpers without a database. These tests run anywhere (no Supabase required) and give fast signal on risk #1 validation contracts and #7 input normalization.

### Changes Required:

#### 1. Validator tests

**File**: `src/lib/validators/child-auth.test.ts` (expand)

**Intent**: Lock Zod rejection messages and coercion behavior for signup/signin form fields — the first line of defense for child-facing error copy.

**Contract**: Cover `usernameSchema` (4–20 alphanumeric, lowercase trim), `picturePasswordSchema` slugs, `avatarIdSchema` coercion, `childSignUpSchema` and `childSignInSchema` happy path + representative failures. Assert `.issues[0].message` strings match production copy.

#### 2. Child-auth helper tests

**File**: `src/lib/child-auth.test.ts` (new)

**Intent**: Protect picture-password canonicalization, pepper guard, and bcrypt round-trip independent of Supabase.

**Contract**: Test `canonicalTriple` normalization (trim, lowercase, pipe join), `isAuthPepperConfigured` true/false at 32-char boundary, `syntheticEmail` format, `hashPicturePassword` + `verifyPicturePassword` round-trip. Use a test pepper via env or `vi.stubEnv` only for `deriveInternalPassword` throw path — do not mock bcrypt for round-trip tests.

### Success Criteria:

#### Automated Verification:

- `npm run test:unit` passes all validator and child-auth tests
- `npm run lint` passes

#### Manual Verification:

- Unit suite completes in under 5 seconds on a typical dev machine
- No Supabase process required for `test:unit`

**Implementation Note**: After completing this phase and all automated verification passes, pause here for manual confirmation from the human that the manual testing was successful before proceeding to the next phase.

---

## Phase 3: Integration Fixtures + Helpers

### Overview

Create shared test infrastructure for Container API calls and two seeded child accounts. Document the local Supabase prerequisite.

### Changes Required:

#### 1. Fixture constants

**File**: `tests/fixtures/constants.ts` (new)

**Intent**: Centralize deterministic credentials and catalog references so tests and seeders share one oracle.

**Contract**: Export child A/B usernames (`testa`, `testb`), picture slugs (from `seed.sql`), avatar ids (1, 2), practice set UUID `a0000000-0000-4000-8000-000000000001`, and `GENERIC_ERROR` string matching `signin.ts:15`.

#### 2. Child seeder

**File**: `tests/fixtures/seed-children.ts` (new)

**Intent**: Create two auth users + `child_profiles` rows after `db reset`, using the same dual-secret model as production signup.

**Contract**: Export `seedTestChildren(admin)` using `createAdminClient` pattern, `syntheticEmail`, `deriveInternalPassword`, `canonicalTriple`, `hashPicturePassword`. Return `{ childA: { id, username }, childB: { id, username } }`. Idempotent: delete existing test users by username before insert, or tolerate `db reset` clean slate.

#### 3. Container helpers

**File**: `tests/helpers/container.ts` (new)

**Intent**: Reduce boilerplate for Astro Container endpoint tests — FormData builders, cookie extraction from redirect responses, `Location` + `error` param parsing.

**Contract**: Export `createContainer()`, `postForm(route, formData, cookies?)`, `parseRedirectError(response)` returning decoded error string, `extractCookies(response)` for session reuse.

#### 4. Supabase availability guard

**File**: `tests/helpers/require-supabase.ts` (new)

**Intent**: Skip integration tests gracefully when local Supabase is not running, with a clear console message — local-only gating per plan decision.

**Contract**: Export `requireSupabase()` called in integration `beforeAll`; throws or `describe.skipIf` when `SUPABASE_URL` unreachable or env vars missing. Message: "Start local Supabase: npx supabase start && npx supabase db reset".

#### 5. Integration setup

**File**: `tests/setup/integration.ts` (new)

**Intent**: Shared `beforeAll` for API integration tests: reset DB, seed children, verify catalog seed present.

**Contract**: Call `seedTestChildren` after reset; export seeded child IDs and a helper to sign in and return cookie header.

#### 6. Prerequisite documentation

**File**: `context/changes/testing-bootstrap-auth-critical-path/deferrals.md` (new)

**Intent**: Capture known security gaps and future work so #7 "throttle plan" requirement is satisfied without implementation.

**Contract**: Sections: **Rate limiting** (absent, deferred to post-MVP; reference S-01 archive), **Timing enumeration** (bcrypt only on existing users, F8 deferred), **Sign-up enumeration** (intentional, out of #7 scope). Link to test-plan risk #7 row.

### Success Criteria:

#### Automated Verification:

- `npm run test:integration` runs (may skip if Supabase down — not a failure in CI-absent env)
- `npm run lint` passes
- `npm run test:unit` still passes (no regression)

#### Manual Verification:

- With `npx supabase start` + `db reset`, `seedTestChildren` creates two rows in `child_profiles` visible in Studio
- Without Supabase, integration suite skips with actionable message (not opaque timeout)

**Implementation Note**: After completing this phase and all automated verification passes, pause here for manual confirmation from the human that the manual testing was successful before proceeding to the next phase.

---

## Phase 4: API Integration Tests (Tier B)

### Overview

Protect risks #3 and #7 at the HTTP boundary using Container API + real Supabase. Sign-in error parity and session ownership are the highest-value integration signals.

### Changes Required:

#### 1. Sign-in integration tests

**File**: `src/pages/api/auth/signin.test.ts` (new)

**Intent**: Prove risk #7 sign-in enumeration protection — unknown username and wrong picture password return identical error text.

**Contract**: Cases: (a) unknown username → 302, `error` = `GENERIC_ERROR`; (b) wrong picture slugs for seeded child A → same `error`; (c) valid credentials → 302 to `/practice` with session cookie. Assert via `parseRedirectError`, not body. Use `requireSupabase` + integration setup.

#### 2. Sign-up integration tests

**File**: `src/pages/api/auth/signup.test.ts` (new)

**Intent**: Protect risk #1 validation/API contract for signup — invalid slugs, missing avatar, and successful redirect. Deliberately **do not** assert sign-up enumeration parity (out of #7 scope).

**Contract**: Cases: invalid picture slug combo → redirect with validation message; duplicate username → `"That name is already taken. Pick another."` (documented accepted risk); valid new username → redirect `/practice`. Reuse catalog slugs from seed.

#### 3. Session complete integration tests

**File**: `src/pages/api/practice/complete.test.ts` (new)

**Intent**: Protect risk #3 — unauthenticated rejection and RLS prevents cross-user session inserts.

**Contract**: Cases: (a) no cookie → 401 JSON `{ error: "Unauthorized" }`; (b) child A authenticated, valid body → 200 `{ ok: true, session }` with `practice_set_id` from constants; (c) child A authenticated, direct Supabase insert attempt with child B's `id` via SSR client → RLS error / zero rows (prove authorization boundary beyond API). Request body schema: `practice_set_id`, `score`, `duration_seconds` per `complete.ts:7-11`.

#### 4. Test-plan cookbook note

**File**: `context/foundation/test-plan.md`

**Intent**: Replace §6.1–§6.2 "TBD" stubs with minimal pointers so the next phase contributor knows where patterns live.

**Contract**: §6.1 points to `src/lib/**/*.test.ts`; §6.2 points to `src/pages/api/**/*.test.ts` and `tests/fixtures/`; one line: "integration requires local Supabase, see `context/changes/testing-bootstrap-auth-critical-path/deferrals.md`".

### Success Criteria:

#### Automated Verification:

- `npm run test:run` passes all unit + integration tests when local Supabase is running
- `npm run test:unit` passes without Supabase
- `npm run lint` passes
- `npm run build` passes (no test-only imports leak into production bundle)

#### Manual Verification:

- Sign-in tests confirm decoded `error` param is byte-identical for unknown user vs wrong password
- Cross-user RLS test fails insert for child B when authenticated as child A (verify in Studio: only A's sessions exist)
- `deferrals.md` readable and linked from plan

**Implementation Note**: After completing this phase and all automated verification passes, pause here for manual confirmation from the human that the manual testing was successful before proceeding to the next phase.

---

## Testing Strategy

### Unit Tests:

- `child-auth.ts` validators: username bounds, slug presence, avatar coercion
- `child-auth.ts` helpers: canonical triple, pepper guard, hash/verify round-trip
- No database, no Container API

### Integration Tests:

- Sign-in: error parity (#7), success redirect + cookie
- Sign-up: validation redirects, duplicate username message (accepted risk)
- Complete: 401 unauthenticated, 200 own session, RLS blocks cross-user insert (#3)
- Require `npx supabase start` + `db reset` + four env vars

### Manual Testing Steps:

1. Stop Supabase → run `npm run test:unit` (pass) and `npm run test:integration` (skip with message)
2. Start Supabase → `db reset` → `npm run test:run` (all pass)
3. Inspect `practice_sessions` in Studio after integration run — only testa sessions, no testb rows from cross-user attempt
4. Read `deferrals.md` — confirm throttle and timing gaps documented

## Performance Considerations

Unit tests should stay sub-second. Integration tests incur `db reset` + bcrypt hashing in setup — acceptable for local-only suite; avoid per-test resets (one `beforeAll` per file or shared setup). bcrypt cost 10 matches production; do not lower for tests.

## Migration Notes

No database migrations. Fixture children are ephemeral — `db reset` wipes them. Do not commit real production keys in `.env.test`; use local Supabase defaults only.

## References

- Related research: `context/changes/testing-bootstrap-auth-critical-path/research.md`
- Test plan: `context/foundation/test-plan.md`
- Sign-in generic errors: `src/pages/api/auth/signin.ts:15,44-50`
- RLS policies: `supabase/migrations/20260627120000_child_domain_schema.sql:146-156`
- F-01 seed contract: `supabase/seed.sql`
- S-01 timing deferral: `context/archive/2026-06-28-child-picture-password-account/reviews/impl-review.md`

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles.

### Phase 1: Test Runner Bootstrap

#### Automated

- [x] 1.1 `npm run test:run` exits 0 with at least one passing test — 172c51d
- [x] 1.2 `npm run lint` passes — 172c51d
- [x] 1.3 `npx astro sync` succeeds — 172c51d

#### Manual

- [x] 1.4 Vitest inherits `@/` alias without manual config — 172c51d
- [x] 1.5 `.env.test` documents all four env vars — 172c51d

### Phase 2: Unit Tests (Tier A)

#### Automated

- [x] 2.1 `npm run test:unit` passes all validator and child-auth tests — 6c729da
- [x] 2.2 `npm run lint` passes — 6c729da

#### Manual

- [x] 2.3 Unit suite completes in under 5 seconds without Supabase — 6c729da

### Phase 3: Integration Fixtures + Helpers

#### Automated

- [x] 3.1 `npm run test:integration` runs without error (skip OK if Supabase down)
- [x] 3.2 `npm run lint` passes
- [x] 3.3 `npm run test:unit` still passes

#### Manual

- [x] 3.4 `seedTestChildren` creates two `child_profiles` rows in Studio
- [x] 3.5 Integration suite skips with actionable message when Supabase is down

### Phase 4: API Integration Tests (Tier B)

#### Automated

- [x] 4.1 `npm run test:run` passes all tests with local Supabase running — 26210bc
- [x] 4.2 `npm run test:unit` passes without Supabase — 26210bc
- [x] 4.3 `npm run lint` passes — 26210bc
- [x] 4.4 `npm run build` passes — 26210bc

#### Manual

- [x] 4.5 Sign-in error param identical for unknown user vs wrong password — 26210bc
- [x] 4.6 Cross-user RLS insert blocked; only child A sessions in Studio — 26210bc
- [x] 4.7 `deferrals.md` complete and linked — 26210bc
