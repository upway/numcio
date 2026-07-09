# Guest Practice Session Implementation Plan

## Overview

Implement roadmap slice `S-03: guest-practice-session` so a child can start and complete the full addition timed loop without signing up/logging in. After the session summary, guests are offered account creation to save progress, while guest results remain ephemeral (not stored in `practice_sessions`).

## Current State Analysis

### Change artifacts
- `context/changes/guest-practice-session/change.md` exists but only contains identity metadata; there is no `frame.md`, `research.md`, `plan.md`, or `plan-brief.md` yet.

### Application implementation (authenticated practice exists)
- `/practice` is protected for authenticated users in `src/middleware.ts` via `PROTECTED_ROUTES = ["/practice"]`, redirecting unauthenticated users to `/auth/signin`.
- `src/pages/practice.astro` only loads `practice_sets` / `practice_problems` when `supabase && user`; when `user` is missing, the picker receives empty arrays.
- `src/components/practice/PracticeApp.tsx` persists the session by always calling `POST /api/practice/complete` in `persistSession()` and then shows `saveFailed` UI when persistence fails (fallback state writes a local `completedSession` but is triggered by API failure).
- `src/pages/api/practice/complete.ts` requires auth (`401 Unauthorized` if `supabase.auth.getUser()` has no user) and inserts into `practice_sessions` with `child_id`.
- `src/components/practice/SessionSummary.tsx` only shows “Play again” and (optionally) the retry UI for persistence failures; there is no account-creation CTA for guests.

### Supabase access control (catalog reads are authenticated-only)
- `supabase/migrations/20260627120000_child_domain_schema.sql` enables RLS for `practice_sets` and `practice_problems` and defines `*_select_authenticated` policies only (no `anon` select policies).

## Desired End State

After this plan completes:
1. A signed-out visitor can open the site and choose to practice “as a guest” (no account).
2. The visitor can complete the timed addition loop (rocket timer + 3-in-a-row reward + session summary).
3. Guest session results are ephemeral: no row is inserted into `practice_sessions` for guests.
4. After the summary, the guest is offered account creation (“save progress” CTA). Declining keeps them in guest mode.
5. Authenticated child flow remains functional, including persistence via `POST /api/practice/complete` and the existing save-failed retry UX.

### Key Discoveries:
- `src/middleware.ts` blocks unauthenticated access to `/practice` through `PROTECTED_ROUTES = ["/practice"]`, so enabling guest access requires changing middleware behavior.
- `src/pages/api/practice/complete.ts` hard-rejects unauthenticated requests with `401`, so guest mode must not call this API.
- `src/components/practice/PracticeApp.tsx` currently treats “persistence failed” as a reason to show an in-memory summary (`setCompletedSession(...)`), so guest mode should deliberately bypass persistence instead of relying on API failure.
- `supabase/migrations/20260627120000_child_domain_schema.sql` lacks `anon` SELECT policies for `practice_sets` / `practice_problems`, so guest catalog reads require an RLS migration change.
- `src/components/practice/SessionSummary.tsx` does not currently include a signup CTA, so FR-010 requires UI additions.

## What We're NOT Doing

- Persist guest progress to `practice_sessions` without login.
- Add new tables or new DB schemas beyond adding RLS policies for anon catalog reads.
- Add automated unit/e2e test infrastructure (no existing app test runner is configured).
- Add subtraction/multiplication practice sets or any non-MVP gamification.

## Implementation Approach

Make `/practice` accessible to anonymous visitors, add RLS policies so anon users can read `practice_sets` and `practice_problems`, and then thread a simple `mode` (guest vs authenticated child) through the practice page into the `PracticeApp` island. In guest mode, bypass `POST /api/practice/complete` and treat session completion as in-memory only, while adding a post-summary signup CTA in `SessionSummary`.

## Critical Implementation Details

`src/components/practice/PracticeApp.tsx` currently calls persistence from `finishSession()` (via `await persistSession(...)`). For the guest experience to be ephemeral (and avoid `401` / confusing retry UI), `persistSession()` must branch on `mode` and in guest mode must *not* call `/api/practice/complete`; instead it should set `completedSession` locally and return success so the app transitions to `summary` cleanly.

## Phase 1: Guest access + practice catalog loading

### Overview

Enable signed-out access to `/practice`, allow anon Supabase reads for the practice catalog, and ensure the practice page/React island can render without requiring `user` data.

### Changes Required:

#### 1. Middleware: allow anon access to `/practice`

**File**: `src/middleware.ts`  
**Intent**: Remove the hard redirect of unauthenticated visitors away from `/practice` so guests can start a session.  
**Contract**: `PROTECTED_ROUTES` should no longer include `"/practice"` (or must be changed to allow anonymous access for that route).

#### 2. Landing CTA for guest mode

**File**: `src/pages/index.astro`  
**Intent**: Give signed-out visitors a clear way to “choose practice as guest”.  
**Contract**: When `Astro.locals.user` is null, render a new primary/secondary CTA linking to `/practice` (guest mode is inferred from auth absence on that page).

#### 3. Topbar: show practice access for guests

**File**: `src/components/Topbar.astro`  
**Intent**: Ensure navigation makes guest practice discoverable even when users arrive from other pages.  
**Contract**: When `user` is null, show a link to `/practice` (label may indicate guest practice).

#### 4. Practice SSR page: load sets/problems for guests

**File**: `src/pages/practice.astro`  
**Intent**: Ensure the practice picker has data regardless of authentication status.  
**Contract**:
- Load `practice_sets` and `practice_problems` even when `user` is null (as long as `supabase` is non-null).
- Only load profile/avatar data when `user` exists.
- Pass a new `mode` prop into `<PracticeApp ... />` (e.g. `mode={user ? "child" : "guest"}`) and ensure props remain consistent with the updated `PracticeApp` contract from Phase 2.

#### 5. Supabase: add anon SELECT for practice catalog

**File**: `supabase/migrations/<new_timestamp>_guest_practice_anon_select.sql`  
**Intent**: Allow guests to read `practice_sets` and `practice_problems` under RLS.  
**Contract**:
- Add `practice_sets_select_anon` policy for `for select to anon using (true)`.
- Add `practice_problems_select_anon` policy for `for select to anon using (true)`.
- Do not change `practice_sessions` persistence policies (guests must not be able to insert `practice_sessions`).

### Success Criteria:

#### Automated Verification:
- [ ] Migration file exists and RLS policies can be applied cleanly: `npx supabase db push`
- [ ] Type checking + linting passes: `npm run lint`
- [ ] Production build passes: `npm run build`

#### Manual Verification:
- [ ] Unauthenticated user can open `/practice` without being redirected to `/auth/signin` and sees the addition-up-to-10 set card.
- [ ] Authenticated child still sees the practice picker (avatar greeting + set card still renders).

**Implementation Note**: After Phase 1 automated verification passes, pause for manual confirmation that guest entry routing and picker loading both work before implementing the guest-specific session completion behavior in Phase 2.

---

## Phase 2: Guest session completion behavior + signup CTA

### Overview

Branch the practice React island into guest vs authenticated child behavior so guests get ephemeral session completion (no persistence) and a post-summary signup CTA.

### Changes Required:

#### 1. PracticeApp: introduce mode-aware persistence + UI copy

**File**: `src/components/practice/PracticeApp.tsx`  
**Intent**: Ensure the session loop works for guests without calling authenticated persistence APIs, and render guest-appropriate headings.  
**Contract**:
- Update props to include `mode: "guest" | "child"`.
- In `persistSession(...)`:
  - If `mode === "guest"`, do not call `fetch("/api/practice/complete", ...)`. Instead, set `completedSession` in-memory (`{ score, duration_seconds, completed_at: nowIso }`), set `saveFailed=false`, and return `true`.
  - If `mode === "child"`, keep the existing persistence flow (call `/api/practice/complete`, set `saveFailed=true` on failure, and keep the existing retry semantics).
- In picker UI:
  - Only show “Hi, {username}!” when `mode === "child"`; for `guest`, show a guest-appropriate heading (e.g. “Pick a practice set”).

#### 2. SessionSummary: add guest signup offer and hide retry UI

**File**: `src/components/practice/SessionSummary.tsx`  
**Intent**: Implement FR-010 by offering account creation after a guest session summary.  
**Contract**:
- Add a `mode` prop to the component.
- When `mode === "guest"`:
  - Render a “Sign up to save progress” CTA linking to `/auth/signup`.
  - Hide any save-failed retry UI (retry only applies to authenticated persistence).
- When `mode === "child"`:
  - Preserve existing save-failed retry UI behavior.

### Success Criteria:

#### Automated Verification:
- [ ] Type checking + linting passes: `npm run lint`
- [ ] Production build passes: `npm run build`

#### Manual Verification:
- [ ] Guest flow: completing a full timed loop shows session summary and the “Sign up to save progress” CTA.
- [ ] Guest ephemerality: no new row appears in `practice_sessions` after a guest completes a session.
- [ ] Guest “Play again”: the user remains unauthenticated (guest mode) and the summary still offers signup afterward.
- [ ] Logged-in flow: save failures still show the existing saveFailed UI + “Try again” for authenticated sessions.

**Implementation Note**: After completing Phase 2, manually confirm guest and child flows separately (do not rely on a single test run).

#### Phase 2 addendum (impl-review `853876e`)

During manual verification of the signup CTA, dev signup API calls failed due to mid-request Vite dep re-bundling. The closing commit also includes:

- **`astro.config.mjs`**: Vite `optimizeDeps` / SSR `noExternal` for `bcryptjs`, `@supabase/*`, `zod`, React — stabilizes Cloudflare dev worker reloads.
- **`src/components/auth/icons.tsx`**, **`FormField.tsx`**, **`ServerError.tsx`**: Inline SVG icons replacing `lucide-react` in auth forms for SSR compatibility.
- **`ChildSignInForm.tsx`**, **`ChildSignUpForm.tsx`**: Refactored to use extracted auth subcomponents.

These support the guest signup path (FR-010) but were not in the original Phase 2 scope.

---

## Phase 3: Catalog failure mode + final integration verification

### Overview

Ensure guest experiences degrade gracefully when catalog access is unavailable and that the overall slice behavior matches the PRD acceptance criteria.

### Changes Required:

#### 1. Guest catalog empty state is user-friendly

**File**: `src/components/practice/PracticeApp.tsx` (and/or `src/pages/practice.astro`)  
**Intent**: When anon catalog reads fail (RLS misconfig, temporary DB issue), prevent guests from getting stuck in a confusing state.  
**Contract**: If `practiceSets` or `problems` end up empty for guest mode, show a clear “Practice unavailable” / “No problems available yet” message and disable session start.

### Success Criteria:

#### Automated Verification:
- [ ] `npm run lint` passes
- [ ] `npm run build` passes

#### Manual Verification:
- [ ] If guests cannot read the catalog, the UI communicates that practice is unavailable and guest cannot start a session.
- [ ] Edge-case sanity: timer expiry ends the session and transitions to summary in both modes.

## Testing Strategy

### Unit Tests:
- None planned (no app test runner configured).

### Integration Tests:
- None in MVP. Verify API behavior manually via browser devtools / network tab:
  - Authenticated POST to `/api/practice/complete` succeeds and inserts into `practice_sessions`.
  - Unauthenticated POST returns `401` (guest flow should never call it).

### Manual Testing Steps:
1. Signed-out:
   1. Open `/` and confirm “Practice as guest” CTA exists.
   2. Click CTA -> open `/practice` -> confirm set picker shows addition-up-to-10.
   3. Start a session -> verify rocket timer animation + 3-in-a-row reward.
   4. Let timer expire -> confirm summary shows score/time and signup CTA.
   5. Click “Play again” -> start another guest session -> confirm signup CTA appears again.
   6. Confirm in Supabase Studio that `practice_sessions` rows were not inserted during guest sessions.
2. Signed-in:
   1. Log in as a child -> open `/practice`.
   2. Start a session -> verify the existing persistence flow saves to `practice_sessions`.
   3. If you can simulate failure (e.g., temporarily break network), confirm saveFailed UI + “Try again” works.

## Performance Considerations

- Guest SSR loads `practice_sets` / `practice_problems` exactly the same way as authenticated mode; payload is bounded by MVP (`addition-up-to-10` and the seeded problem set).
- Guest mode avoids extra client calls by bypassing `/api/practice/complete`.

## Migration Notes

- Add a new Supabase migration that introduces `anon` SELECT policies for the practice catalog tables only.
- Do not relax RLS for `practice_sessions` inserts: guest results must remain ephemeral per PRD FR-009/FR-010.

## References

- Roadmap slice `S-03: guest-practice-session`: `context/foundation/roadmap.md`
- PRD guest requirements (US-02, FR-009, FR-010): `context/foundation/prd.md`
- Existing authenticated practice implementation:
  - Middleware gate: `src/middleware.ts`
  - Practice SSR page: `src/pages/practice.astro`
  - Session persistence API: `src/pages/api/practice/complete.ts`
  - Session state machine + persistence: `src/components/practice/PracticeApp.tsx`
  - Summary UI: `src/components/practice/SessionSummary.tsx`
- Current RLS baseline (authenticated-only catalog reads): `supabase/migrations/20260627120000_child_domain_schema.sql`

## Progress

### Phase 1: Guest access + practice catalog loading

#### Automated

- [x] 1.1 Migration file exists and RLS policies can be applied cleanly (npx supabase db push) — ae1d9bd
- [x] 1.2 Type checking + linting passes (npm run lint) — ae1d9bd
- [x] 1.3 Production build passes (npm run build) — ae1d9bd

#### Manual

- [x] 1.4 Unauthenticated user can open `/practice` without redirect and sees addition-up-to-10 set card — ae1d9bd
- [x] 1.5 Authenticated child still sees the practice picker — ae1d9bd

### Phase 2: Guest session completion behavior + signup CTA

#### Automated

- [x] 2.1 Type checking + linting passes (npm run lint) — 853876e
- [x] 2.2 Production build passes (npm run build) — 853876e

#### Manual

- [x] 2.3 Guest flow shows summary + signup CTA after completing timed loop — 853876e
- [x] 2.4 Guest ephemerality: no rows inserted into `practice_sessions` — 853876e
- [x] 2.5 Guest Play again keeps guest mode and keeps signup CTA behavior — 853876e
- [x] 2.6 Logged-in flow retains saveFailed + retry UI semantics on persistence failure — 853876e

### Phase 3: Catalog failure mode + final integration verification

#### Automated

- [x] 3.1 Lint passes — 2597fdc
- [x] 3.2 Build passes — 2597fdc

#### Manual

- [ ] 3.3 Guest catalog access failure communicates unavailability and blocks session start
- [ ] 3.4 Timer expiry ends the session and transitions to summary in both modes

#### Phase 3 addendum (impl-review phase 3)

The working-tree diff also includes save-race hardening from Phase 2 review F5 (not in the original Phase 3 scope):

- **`PracticeApp.tsx`**: `saveGenerationRef` + `isSavingRef` guards in `persistSession`, `handleRetrySave`, and `startSet` — prevents stale async save responses and overlapping retry POSTs during child persistence.

Bundled with the catalog empty-state UI in the same uncommitted changes; closes the deferred Phase 2 observation.

