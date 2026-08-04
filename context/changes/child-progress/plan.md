# Child Progress Check — Implementation Plan

## Overview

Add a logged-in-only `/progress` page where a child can see their last 5 saved practice sessions as kid-readable trip cards (score + set title, no duration charts). Entry via Topbar **Progress** and a child-only SessionSummary CTA. Guests are dual-gated (middleware + page redirect). No schema/RLS changes — first read consumer of `practice_sessions`.

## Current State Analysis

`practice_sessions` already stores `score`, `duration_seconds`, `completed_at`, and FKs with SELECT/INSERT-own RLS and a `(child_id, completed_at DESC)` index. The only app write path is `POST /api/practice/complete`; guests never persist. A prior SSR `lastSession` query was removed unused (archive F5). There is no list API, progress page, or Topbar Progress link.

Kid chrome is Topbar + `/practice` (auth home). Middleware only attaches `locals.user` — no redirects. `SessionSummary` shows score + time + Play again; guests get “Sign up to save progress”; children have no secondary CTA. Mid-session already teaches rocket/stars metaphors; summary and charts are the wrong visual language for S-10.

Research (`research.md`) and planning locked: avatar + last 5 trip cards; score as “problems solved”; set title for trip identity; omit duration (mixed historical lengths from shorter-session); empty → Practice; dual auth gate; unit + one Playwright smoke.

### Key Discoveries:

- Shell to mirror: `src/pages/practice.astro` — Layout + `bg-cosmic` + Topbar + glass panel; profile SSR is an inline two-query (`child_profiles` → `avatars`).
- No nested Supabase embeds in `src/` yet; FK `practice_sessions.practice_set_id` → `practice_sets` supports title resolution (embed or sequential).
- `LastSessionDTO` is thin write-response shape (no `id`, no set title) — progress needs a separate list DTO.
- E2E seed creates `testa`/`testb` with **zero** sessions — smoke should assert guest redirect + logged-in empty/Topbar, not a full UI complete flow.
- `PROTECTED_ROUTES` / dashboard mentions in `CLAUDE.md` are stale; this change introduces the first real protected page.

## Desired End State

A logged-in child can open `/progress` (Topbar or “See my progress” after a saved session), see “Hi, {username}!” with their avatar, and either:

1. **Empty:** short kid copy + primary CTA to `/practice`, or
2. **Populated:** up to 5 recent trip cards — each showing score (“problems solved”) and practice set title — no duration, no charts, no accuracy %.

Guests hitting `/progress` are redirected to `/auth/signin` (middleware and page). Guests never see a Progress Topbar link. Guest SessionSummary CTA unchanged.

### Verification:

1. Sign in as child with no sessions → Topbar shows Progress → `/progress` empty state → CTA to Practice.
2. Complete a session as child → summary shows “See my progress” → page lists that trip with score + set title.
3. Open `/progress` as guest (or signed out) → redirect to sign-in; Topbar has no Progress link.
4. Unit tests cover list mapping / limit; Playwright smoke covers guest redirect + logged-in empty/Topbar.

## What We're NOT Doing

- Parent dashboard, admin panel, or adult analytics
- Full success history / infinite scroll / dense tables
- Charts, accuracy %, leaderboards, streak persistence
- Showing duration on progress cards
- Schema, RLS, or `POST /api/practice/complete` contract changes
- Mounting `RocketTimer` / `StreakReward` as live session widgets on progress
- Guest progress view or ephemeral-session history
- Seeding `practice_sessions` in Playwright DB seed (empty-state smoke is enough for v1)
- Avatar unlock / progression cosmetics
- Fixing all stale dashboard docs beyond a light middleware/`PROTECTED_ROUTES` sync when touching middleware

## Implementation Approach

Three phases: (1) list DTO + pure/testable helper that returns last 5 sessions with set titles; (2) dual auth gate + `/progress` Astro SSR page (avatar greeting, trip cards or empty) + Topbar link; (3) SessionSummary child CTA + Playwright smoke. Prefer **Astro SSR markup** for the list (static, no client state); React island only if motion polish is added later — out of scope for v1.

## Critical Implementation Details

**Dual gate order:** Middleware redirects unauthenticated `/progress` before the page runs; the page still checks `!Astro.locals.user` and redirects — defense in depth per product decision. Leave `/practice` public.

**Omit duration on cards:** Historical `duration_seconds` may mix old ≤300 and new ≤120 caps; clock-first UI also conflicts with the rocket metaphor. Cards show score + set title only.

**E2E data reality:** Fresh Playwright seed has zero sessions. Smoke asserts guest → `/auth/signin` and logged-in → empty state + Progress in Topbar. Populated trip cards are covered by unit tests on the mapper plus manual verification after a real session.

### Implementation addendum (impl-review)

Accepted scaffolding outside the original Changes Required list (no session seeding; scope guardrails intact):

- `eslint.config.js` — disable `@typescript-eslint/no-misused-promises` for `*.astro` (astro-eslint-parser crashes on frontmatter `return Astro.redirect`).
- `tests/fixtures/seed-children.ts` — create fixture children sequentially (parallel `createUser` flaked after `db reset`).

---

## Phase 1: Progress list contract

### Overview

Introduce a progress-session DTO and a `src/lib/` helper that loads the last 5 own sessions with set titles, unit-tested without React/Astro.

### Changes Required:

#### 1. Progress session DTO

**File**: `src/types.ts`

**Intent**: Give the progress UI a read model distinct from the thin complete-API `LastSessionDTO`.

**Contract**: Add e.g. `ProgressSessionDTO` with at least `id`, `score`, `completed_at`, and `practice_set_title` (string). Do not widen `LastSessionDTO` or change the complete API response.

#### 2. List helper + history limit

**File**: `src/lib/practice/list-child-sessions.ts` (name may vary; keep under `src/lib/practice/`)

**Intent**: Centralize “last N own sessions with set title” so Vitest can lock the contract and `progress.astro` stays thin.

**Contract**: Export a constant `PROGRESS_HISTORY_LIMIT = 5` and a function that, given a Supabase client and `childId`, returns `ProgressSessionDTO[]` ordered by `completed_at` descending, limited to 5. Resolve set title via embed or sequential query against `practice_sets`. On query failure, return empty array or surface a typed error — pick one approach and document it in the helper; page treats empty as empty state.

#### 3. Unit tests for list mapping / limit

**File**: `src/lib/practice/list-child-sessions.test.ts` (alongside helper)

**Intent**: Protect limit, ordering expectation, and title mapping without hitting the network (mock client or pure mapper extraction).

**Contract**: Cover at least: more than 5 rows → only 5 returned; title present on DTO; missing/null set title falls back to a safe kid-readable placeholder (e.g. “Practice”) rather than crashing. Prefer testing a pure mapper if the Supabase client is awkward to mock.

### Success Criteria:

#### Automated Verification:

- Unit tests pass: `npm run test:unit`
- Full unit/integration run passes: `npm run test:run`
- Linting passes: `npm run lint`

#### Manual Verification:

- None for this phase (no UI yet)

**Implementation Note**: After automated verification passes, proceed to Phase 2 (no UI manual gate for Phase 1).

---

## Phase 2: Auth gate + `/progress` page + Topbar

### Overview

Protect `/progress` in middleware and on the page; render Astro SSR progress UI (avatar + trips or empty); add Topbar Progress for logged-in children only.

### Changes Required:

#### 1. Middleware path gate

**File**: `src/middleware.ts`

**Intent**: Centrally redirect unauthenticated visitors away from `/progress` while leaving practice and auth public.

**Contract**: After resolving `locals.user`, if pathname is `/progress` (normalize trailing slash if the app serves it) and `!user`, `return context.redirect("/auth/signin")`. Optionally sync `CLAUDE.md` Environment/Auth notes so `PROTECTED_ROUTES` matches reality (path list or “page + middleware for `/progress`”).

#### 2. `/progress` Astro page

**File**: `src/pages/progress.astro` (new)

**Intent**: First read UI for saved sessions — kid-readable, same cosmic shell as practice.

**Contract**:

- `if (!Astro.locals.user) return Astro.redirect("/auth/signin");`
- SSR-load username + avatar (same two-query pattern as `practice.astro`) and `listChildSessions(...)`.
- Shell: `Layout` title e.g. “Progress” → `bg-cosmic` → `max-w-3xl` → `Topbar` → glass panel.
- Header: avatar image via `avatarImageUrl` + “Hi, {username}!” (match picker greeting tone).
- If sessions length 0: friendly empty copy + primary link/button to `/practice`.
- If sessions present: up to 5 trip rows (glass `bg-white/5` style like set picker) showing score + “problems solved” + set title; no duration; optional small rocket/star static asset for metaphor — do not mount live `RocketTimer`/`StreakReward`.
- Pure Astro markup (no React island required for v1).

#### 3. Topbar Progress link

**File**: `src/components/Topbar.astro`

**Intent**: Durable nav entry for logged-in children only.

**Contract**: In the `user ?` branch, add a Progress link to `/progress` beside Practice (same link styling). Guest branch unchanged (no Progress).

### Success Criteria:

#### Automated Verification:

- Linting passes: `npm run lint`
- Full test run passes: `npm run test:run`
- Build succeeds: `npm run build`

#### Manual Verification:

- Signed-in child with no sessions: Topbar Progress → empty state → Practice CTA works
- After completing a session: `/progress` shows that trip with score + set title (no duration)
- Guest: no Progress in Topbar; visiting `/progress` redirects to sign-in
- Visual tone matches practice cosmic glass (not charts / dense table)

**Implementation Note**: After completing this phase and all automated verification passes, pause here for manual confirmation before Phase 3.

---

## Phase 3: SessionSummary CTA + e2e smoke

### Overview

Add child-only “See my progress” on the post-session summary and a desktop Playwright smoke for guest redirect + logged-in empty/Topbar.

### Changes Required:

#### 1. Child progress CTA on summary

**Files**: `src/components/practice/SessionSummary.tsx`; optionally `src/lib/practice/guest-session.ts` (or small progress constants module)

**Intent**: Discoverability right after a win, without showing Progress to guests.

**Contract**: When `mode === "child"`, render a secondary link “See my progress” → `/progress`, styled like the guest signup outline link (`min-h-12`, glass border). Keep guest “Sign up to save progress” unchanged. Export `CHILD_PROGRESS_HREF = "/progress"` next to `GUEST_SIGNUP_HREF` if that keeps imports clean. Hide or de-emphasize nothing about Play again — Play again stays primary.

#### 2. Playwright smoke

**File**: `tests/e2e/child-progress.spec.ts` (new; desktop chromium project)

**Intent**: Lock the new auth surface and empty entry path in CI-style e2e.

**Contract**:

- `test.skip(!isE2eReady(), …)` and `markE2eTestComplete()` where required by existing Windows runner patterns.
- **Guest:** `page.goto("/progress")` → ends on `/auth/signin` (middleware and/or page).
- **Logged-in:** `signInViaBrowser` → assert Topbar has Progress → `goto("/progress")` → empty-state copy/CTA visible (seed has zero sessions).
- Do **not** require a full practice-complete flow for trip cards in this smoke.

#### 3. Optional unit touch for CTA constant

**File**: existing guest-session or new constants test if the team already tests href exports

**Intent**: Only if a trivial assertion fits existing patterns; otherwise rely on e2e + manual.

**Contract**: No new React Testing Library suite required for SessionSummary.

### Success Criteria:

#### Automated Verification:

- Unit tests pass: `npm run test:unit`
- Full test run passes: `npm run test:run`
- E2E smoke passes: `npm run test:e2e -- child-progress` (or project filter matching the new file)
- Linting passes: `npm run lint`

#### Manual Verification:

- Child completes session → summary shows “See my progress” → lands on `/progress` with the new trip listed
- Guest summary still shows only signup CTA (no Progress link)
- Progress page still readable on a narrow/mobile viewport

**Implementation Note**: After automated verification passes, pause for manual confirmation that the summary CTA and populated list feel right for a 7–9 year old.

---

## Testing Strategy

### Unit Tests:

- Progress list helper / mapper: limit 5, title mapping, safe fallback title
- No requirement to mock full Astro page render

### Integration Tests:

- None required for a new GET list API (SSR-only). Existing `complete` API tests unchanged.

### E2E:

- One desktop smoke: guest redirect + logged-in Topbar Progress + empty state
- Populated cards: manual after a real session (or future seed enhancement — out of scope)

### Manual Testing Steps:

1. Sign in as child → Progress → empty → Go practice → finish session → See my progress → card shows score + set title.
2. Sign out → confirm no Progress link → hit `/progress` → sign-in redirect.
3. Guest practice → summary has signup, not progress.

## Performance Considerations

Listing max 5 rows with existing index `(child_id, completed_at DESC)` is negligible. No caching layer. Avoid loading full problem sets on the progress page.

## Migration Notes

No DB migration. Existing session rows appear as soon as the page ships. Duration fields remain in DB for summary/API but are unused on progress cards.

## References

- Related research: `context/changes/child-progress/research.md`
- Roadmap S-10: `context/foundation/roadmap.md`
- Shell pattern: `src/pages/practice.astro`
- Write path: `src/pages/api/practice/complete.ts`
- Summary CTA mirror: `src/components/practice/SessionSummary.tsx`
- E2E auth helper: `tests/e2e/helpers/auth.ts`
- Archive F5 (removed unused lastSession): `context/archive/2026-06-28-addition-practice-session/`

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Progress list contract

#### Automated

- [x] 1.1 Unit tests pass: `npm run test:unit` — 759ff08
- [x] 1.2 Full unit/integration run passes: `npm run test:run` — 759ff08
- [x] 1.3 Linting passes: `npm run lint` — 759ff08

### Phase 2: Auth gate + `/progress` page + Topbar

#### Automated

- [x] 2.1 Linting passes: `npm run lint` — e392686
- [x] 2.2 Full test run passes: `npm run test:run` — e392686
- [x] 2.3 Build succeeds: `npm run build` — e392686

#### Manual

- [x] 2.4 Signed-in child with no sessions: Topbar Progress → empty state → Practice CTA works — e392686
- [x] 2.5 After completing a session: `/progress` shows that trip with score + set title (no duration) — e392686
- [x] 2.6 Guest: no Progress in Topbar; visiting `/progress` redirects to sign-in — e392686
- [x] 2.7 Visual tone matches practice cosmic glass (not charts / dense table) — e392686

### Phase 3: SessionSummary CTA + e2e smoke

#### Automated

- [x] 3.1 Unit tests pass: `npm run test:unit` — 6ee3249
- [x] 3.2 Full test run passes: `npm run test:run` — 6ee3249
- [x] 3.3 E2E smoke passes: `npm run test:e2e -- child-progress` — 6ee3249
- [x] 3.4 Linting passes: `npm run lint` — 6ee3249

#### Manual

- [x] 3.5 Child completes session → summary shows “See my progress” → lands on `/progress` with the new trip listed — 6ee3249
- [x] 3.6 Guest summary still shows only signup CTA (no Progress link) — 6ee3249
- [x] 3.7 Progress page still readable on a narrow/mobile viewport — 6ee3249
