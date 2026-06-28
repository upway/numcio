# Child Picture-Password Account Implementation Plan

## Overview

Replace the starter email/password auth with child username + three-image picture password signup and login (roadmap S-01). Accounts are backed by F-01 tables (`child_profiles`, `password_images`, `avatars`) and Supabase cookie sessions via synthetic `{username}@numcio.local` emails. After auth, children land on a protected `/practice` stub that S-02 will flesh out.

## Current State Analysis

- **F-01 complete:** `child_profiles`, `password_images`, `avatars` migrated with RLS and seed data (`supabase/migrations/20260627120000_child_domain_schema.sql`, `supabase/seed.sql`). Domain types in `src/types.ts`.
- **Starter auth only:** Email/password flows in `src/pages/auth/{signin,signup}.astro`, `src/pages/api/auth/{signin,signup,signout}.ts`, `src/components/auth/{SignInForm,SignUpForm}.tsx`. Middleware protects `/dashboard` only (`src/middleware.ts`).
- **No child auth code:** No hashing, username lookup, image pickers, or queries against domain tables from app code.
- **Env gap:** Only `SUPABASE_URL` + `SUPABASE_KEY` (anon) declared in `astro.config.mjs`. Service-role key needed for pre-session username lookup at login.
- **Validation gap:** `CLAUDE.md` requires Zod on API routes; no Zod usage in `src/` yet.

### Key Discoveries:

- `child_profiles.id` must equal `auth.users.id` — existing middleware `getUser()` + RLS `auth.uid()` work without custom session logic (`context/changes/child-domain-schema/plan.md:48`).
- Catalog tables are anon-readable — signup pages can load `password_images` and `avatars` before a session exists (`supabase/migrations/20260627120000_child_domain_schema.sql:15-48`).
- `password_hash` is row-readable by the owning session — never SELECT it into the browser; service-role lookup selects only `id` + `password_hash` server-side (`context/changes/child-domain-schema/reviews/impl-review.md:74-81`).
- Local Supabase has `enable_confirmations = false` — `signUp()` returns an immediate session so `child_profiles` INSERT with `id = auth.uid()` works. Hosted Supabase must match or signup profile INSERT will fail.

## Desired End State

1. Child opens `/auth/signup`, picks username (4–20 alphanumeric), one image from each category (fruit/animal/food), and a static avatar — all rendered as SVG tiles.
2. Submit creates `auth.users` (synthetic email) + `child_profiles` row (bcrypt picture-password hash) and redirects to `/practice`.
3. Child opens `/auth/signin`, enters username + same three image picks; server verifies hash via service-role lookup, establishes cookie session, redirects to `/practice`.
4. `/practice` is protected — unauthenticated visitors redirect to `/auth/signin`. Page shows username + avatar as a stub for S-02.
5. Email/password routes, confirm-email page, and `/dashboard` are removed. Topbar links point to child auth routes.
6. `npm run lint` and `npm run build` pass. Manual signup → login → practice → signout flow works against local Supabase.

## What We're NOT Doing

- Addition practice session UI, timer, or streak rewards (S-02: `addition-practice-session`)
- Parent/admin roles, email collection, or account recovery flows
- Picture-password change or avatar change after signup
- Account deletion
- Rate limiting / brute-force protection beyond generic error messages (defer unless abuse observed)
- Hosted Supabase migration push or production deploy wiring (see `context/deployment/deploy-plan.md`)
- Automated unit/integration test runner (none configured in repo)

## Implementation Approach

Four phases: auth foundation first (hashing, service-role client, validation), then SVG catalog assets, then signup flow, then login + cleanup. Reuse existing Astro → React island → POST API → redirect error pattern from starter auth.

**Dual-secret model:** Picture password (user-facing, bcrypt-hashed in `child_profiles`) is verified before session creation. Supabase Auth password is a deterministic server-side secret derived from username + `AUTH_PEPPER` env var — never shown to the child, never stored in `child_profiles`. Same derivation at signup and login enables `signInWithPassword` after picture verification without persisting the auth password.

## Critical Implementation Details

**Signup orphan cleanup:** If `signUp()` succeeds but `child_profiles` INSERT fails, delete the orphan `auth.users` row via service-role `auth.admin.deleteUser` before returning the error — prevents username lockout on retry.

**Hosted email confirmations:** Document in deploy notes that hosted Supabase Auth must disable email confirmation for synthetic child emails. Without this, `signUp()` returns no session and profile INSERT fails RLS.

## Phase 1: Auth Foundation

### Overview

Add server-only auth helpers, service-role Supabase client, Zod validation schemas, and required dependencies/env vars. No user-facing pages yet.

### Changes Required:

#### 1. Dependencies

**File**: `package.json`

**Intent**: Add runtime packages for password hashing and API input validation.

**Contract**: Direct dependencies on `bcryptjs`, `zod`, and `@types/bcryptjs` (devDependency).

#### 2. Environment schema

**File**: `astro.config.mjs`

**Intent**: Declare server-only secrets for service-role DB access and internal auth password derivation.

**Contract**: New optional secret env fields: `SUPABASE_SERVICE_ROLE_KEY`, `AUTH_PEPPER` (random string, min 32 chars). Existing `SUPABASE_URL` + `SUPABASE_KEY` unchanged.

**File**: `.env.example`

**Intent**: Document all four Supabase-related vars plus `AUTH_PEPPER` for local dev.

**Contract**: Add placeholder lines for `SUPABASE_SERVICE_ROLE_KEY` and `AUTH_PEPPER` with brief comments (service role from `npx supabase status`; pepper = any long random string).

#### 3. Service-role Supabase client

**File**: `src/lib/supabase-admin.ts`

**Intent**: Factory for server-only Supabase client using service-role key — bypasses RLS for username lookup and orphan cleanup. Never import from client-side code.

**Contract**: Export `createAdminClient(): SupabaseClient<Database> | null` — returns null when `SUPABASE_URL` or `SUPABASE_SERVICE_ROLE_KEY` unset. No cookie handling (stateless admin client).

#### 4. Child auth helpers

**File**: `src/lib/child-auth.ts`

**Intent**: Centralize picture-password canonicalization, bcrypt hash/compare, synthetic email, internal auth password derivation, and username-scoped profile lookup.

**Contract**:

- `syntheticEmail(username: string): string` → `{username}@numcio.local` (lowercase username in local part)
- `canonicalTriple(fruitSlug: string, animalSlug: string, foodSlug: string): string` → `{fruit}|{animal}|{food}` (lowercase slugs)
- `hashPicturePassword(triple: string): Promise<string>` — bcrypt cost factor 10
- `verifyPicturePassword(triple: string, hash: string): Promise<boolean>`
- `deriveInternalPassword(username: string): string` — HMAC-SHA256 of normalized username keyed by `AUTH_PEPPER`, truncated/base64url to satisfy Supabase min password length
- `lookupChildByUsername(username: string): Promise<{ id: string; password_hash: string } | null>` — admin client, `child_profiles` filtered by exact username (case-insensitive match via `ilike` or normalized lowercase storage), selects only `id, password_hash`

#### 5. Zod validation schemas

**File**: `src/lib/validators/child-auth.ts`

**Intent**: Shared client/server validation contracts for signup and login payloads.

**Contract**:

- `usernameSchema` — trim, lowercase store/compare, regex `^[a-z0-9]{4,20}$`, user-facing message for length/charset violations
- `picturePasswordSchema` — object with `fruit_slug`, `animal_slug`, `food_slug` (non-empty strings matching known catalog slugs validated server-side against DB)
- `avatarIdSchema` — positive integer
- `childSignUpSchema` — username + picture password fields + `avatar_id`
- `childSignInSchema` — username + picture password fields (no avatar)

#### 6. Config status update

**File**: `src/lib/config-status.ts`

**Intent**: Surface missing service-role key in dev config banner so login failures are diagnosable.

**Contract**: Extend status check to flag when `SUPABASE_SERVICE_ROLE_KEY` is absent (child login requires it).

### Success Criteria:

#### Automated Verification:

- `npm install` succeeds with new dependencies
- `npm run lint` passes
- `npm run build` passes (env vars may be dummy values in CI)

#### Manual Verification:

- Import `child-auth` helpers in a scratch script or API route smoke test — hash/verify round-trip works
- `createAdminClient()` returns non-null when local `.env` has service role key from `npx supabase status`

**Implementation Note**: After completing this phase and all automated verification passes, pause here for manual confirmation from the human that the manual testing was successful before proceeding to the next phase.

---

## Phase 2: Catalog Assets

### Overview

Add child-friendly SVG illustrations for all seeded password images and avatars, plus a slug-to-URL mapping helper for React pickers.

### Changes Required:

#### 1. Password image SVGs

**File**: `public/catalog/password/{slug}.svg` (18 files)

**Intent**: One flat, colorful, child-friendly SVG per `password_images` seed slug (apple, banana, … soup).

**Contract**: Filename matches DB `slug` exactly. Consistent canvas size (~64×64 viewBox). No text labels inside SVG (label comes from DB `label` column). Style: simple shapes, high contrast, readable at touch-target sizes.

#### 2. Avatar SVGs

**File**: `public/catalog/avatars/{slug}.svg` (6 files)

**Intent**: One SVG per `avatars` seed slug (rocket, star, dino, cat, robot, rainbow).

**Contract**: Same sizing/style conventions as password images. Distinct silhouettes recognizable by ages 7–9.

#### 3. Asset path helper

**File**: `src/lib/catalog-assets.ts`

**Intent**: Single source for constructing public asset URLs from catalog slugs — keeps pickers decoupled from path conventions.

**Contract**:

- `passwordImageUrl(slug: string): string` → `/catalog/password/{slug}.svg`
- `avatarImageUrl(slug: string): string` → `/catalog/avatars/{slug}.svg`

### Success Criteria:

#### Automated Verification:

- All 24 SVG files exist at expected paths (18 password + 6 avatar)
- `npm run lint` passes
- `npm run build` passes (static assets copied to output)

#### Manual Verification:

- Open a few SVG URLs in browser during `npm run dev` — render crisply at 48px and 64px
- Spot-check every slug from `supabase/seed.sql` has a matching file

**Implementation Note**: After completing this phase and all automated verification passes, pause here for manual confirmation from the human that the manual testing was successful before proceeding to the next phase.

---

## Phase 3: Child Signup

### Overview

Replace signup page and API with child flow: load catalogs server-side, render pickers, create auth user + profile, redirect to `/practice`.

### Changes Required:

#### 1. Shared picker components

**File**: `src/components/auth/ImagePickerGrid.tsx`

**Intent**: Reusable touch-friendly grid of selectable image tiles (used by picture-password and avatar pickers).

**Contract**: Props: `items: { id: number; slug: string; label: string }[]`, `imageUrl: (slug) => string`, `selectedId: number | null`, `onSelect`, `name` (hidden input base name), `columns` (default 3). Selected state: visible ring/border, `aria-pressed`. Minimum touch target 44×44px. Hidden inputs submit slug or id as required by parent form.

**File**: `src/components/auth/PicturePasswordPicker.tsx`

**Intent**: Three labeled sections (Fruit, Animal, Food) each rendering one `ImagePickerGrid` filtered by category.

**Contract**: Emits `fruit_slug`, `animal_slug`, `food_slug` via hidden inputs. Client-side validation: one pick per category required before submit.

**File**: `src/components/auth/AvatarPicker.tsx`

**Intent**: Single grid for avatar selection at signup.

**Contract**: Hidden input `avatar_id` (numeric). One selection required.

#### 2. Child signup form

**File**: `src/components/auth/ChildSignUpForm.tsx`

**Intent**: Replace `SignUpForm.tsx` — username field + picture password picker + avatar picker, following existing form pattern (`method="POST"`, client validate gate, `ServerError`, `SubmitButton`).

**Contract**: POST to `/api/auth/signup`. Props: `serverError`, catalog data (`passwordImages`, `avatars`) passed from Astro. Username input: large text, alphanumeric hint. No email fields.

#### 3. Signup page

**File**: `src/pages/auth/signup.astro`

**Intent**: Server-render signup shell; fetch catalogs via anon Supabase client before auth exists.

**Contract**: Astro frontmatter queries `password_images` (ordered by category, slug) and `avatars` (ordered by slug). Pass rows + `serverError` from `?error=` to `ChildSignUpForm` with `client:load`. Child-friendly copy ("Pick your secret pictures!"). Link to signin page.

#### 4. Signup API route

**File**: `src/pages/api/auth/signup.ts`

**Intent**: Replace email signup — validate input, create Supabase user, insert profile, establish session.

**Contract**:

1. `export const prerender = false`
2. Parse `formData` → `childSignUpSchema.safeParse` — on fail redirect `/auth/signup?error=...`
3. Verify `avatar_id` exists and each picture slug exists in `password_images` with correct category (admin or anon client query)
4. Check username uniqueness via admin client — if taken, redirect with generic "Username already taken" (acceptable to reveal; usernames are public identifiers children choose)
5. `canonicalTriple` → `hashPicturePassword`
6. `signUp({ email: syntheticEmail(username), password: deriveInternalPassword(username) })` — on the cookie SSR client (`createClient`), so the session cookie is written and the subsequent INSERT has `auth.uid()`; the admin client is used only for the uniqueness/slug checks and orphan cleanup
7. On auth error → redirect with message
8. `insert child_profiles { id: authUser.id, username, password_hash, avatar_id }` via the same cookie SSR client (session-bound, so RLS `with check (id = auth.uid())` passes)
9. On profile INSERT fail → admin `deleteUser(authUser.id)` then redirect with error
10. Success → redirect `/practice`

#### 5. Remove obsolete signup component

**File**: `src/components/auth/SignUpForm.tsx`

**Intent**: Delete — replaced by `ChildSignUpForm.tsx`.

**Contract**: File removed. No remaining imports.

### Success Criteria:

#### Automated Verification:

- `npm run lint` passes
- `npm run build` passes

#### Manual Verification:

- `npx supabase start` + `npx supabase db reset` — signup page loads all 18 password images and 6 avatars
- Create account with valid picks → lands on `/practice` with session cookie set
- Duplicate username → error on signup page
- Invalid slug tamper (devtools hidden input) → server rejects
- `child_profiles` row in Studio matches username, avatar_id, and bcrypt hash

**Implementation Note**: After completing this phase and all automated verification passes, pause here for manual confirmation from the human that the manual testing was successful before proceeding to the next phase.

---

## Phase 4: Child Login + Cleanup

### Overview

Replace signin flow, add protected `/practice` stub, retire email auth artifacts, update navigation and middleware.

### Changes Required:

#### 1. Child signin form

**File**: `src/components/auth/ChildSignInForm.tsx`

**Intent**: Username + three-category picture password picker (no avatar). Same POST/validate pattern as signup.

**Contract**: POST to `/api/auth/signin`. Props: `serverError`, `passwordImages` (catalog for pickers).

#### 2. Signin page

**File**: `src/pages/auth/signin.astro`

**Intent**: Server-render login shell with password image catalog.

**Contract**: Fetch `password_images` via anon client. Mount `ChildSignInForm` with `client:load`. Link to signup. Child-friendly heading ("Welcome back!").

#### 3. Signin API route

**File**: `src/pages/api/auth/signin.ts`

**Intent**: Replace email signin — verify picture password, then establish Supabase session.

**Contract**:

1. `export const prerender = false`
2. `childSignInSchema.safeParse(formData)` — on fail redirect with error
3. `lookupChildByUsername(username)` via admin client — if null, redirect `/auth/signin?error=` with **generic** message ("Hmm, that didn't work. Try again.")
4. `verifyPicturePassword(canonicalTriple(...), row.password_hash)` — if false, same generic message (no username enumeration)
5. `signInWithPassword({ email: syntheticEmail(username), password: deriveInternalPassword(username) })` — **must run on the cookie SSR client (`createClient`), not the admin client**, so the session cookie is written; the admin client is used only for the `lookupChildByUsername` step
6. On auth error → generic message (don't leak Supabase internals)
7. Success → redirect `/practice`

#### 4. Practice landing stub

**File**: `src/pages/practice.astro`

**Intent**: Protected post-auth landing page — S-02 entry point. Shows child identity so login success is verifiable.

**Contract**: Requires session (middleware). Query `child_profiles` selecting only `username, avatar_id` (+ join `avatars` for label/slug) — never `password_hash`. Display avatar SVG + username greeting. Placeholder copy ("Pick a practice set — coming soon!"). Mount `Topbar.astro` here so the nav (and its sign-out) is actually rendered on a live page — Topbar is currently orphaned (only `Welcome.astro` imports it, and nothing imports `Welcome.astro`). Reuse existing `/api/auth/signout`.

#### 5. Middleware update

**File**: `src/middleware.ts`

**Intent**: Protect practice routes; redirect unauthenticated users to child signin.

**Contract**: `PROTECTED_ROUTES = ["/practice"]`. Remove `/dashboard`. Unauthenticated redirect target: `/auth/signin`.

#### 6. Navigation update

**File**: `src/components/Topbar.astro`

**Intent**: Point nav links to child auth routes based on auth state. Note: Topbar is only rendered once mounted in `practice.astro` (#4) — editing it has no visible effect otherwise.

**Contract**: Branch on `Astro.locals.user` (already populated by middleware — no new query in Topbar). Signed-in state: link to `/practice` instead of `/dashboard` + sign-out form. Signed-out: links to `/auth/signin` and `/auth/signup`. The username/avatar greeting is **not** shown in Topbar; it lives on `practice.astro`, which already fetches the child profile per-page (#4). Do **not** add a `child_profiles` lookup to middleware — it runs on every request (incl. static assets and API routes) and would double DB round-trips for a value only `practice.astro` needs.

#### 7. Retire starter auth artifacts

**Files to delete**:

- `src/pages/auth/confirm-email.astro`
- `src/pages/dashboard.astro`
- `src/components/auth/SignInForm.tsx`
- `src/components/auth/PasswordToggle.tsx` (only used by email forms)
- `src/components/Welcome.astro` (dead — nothing imports it; was the only Topbar consumer)

**File**: `src/pages/api/auth/signout.ts`

**Intent**: Keep unchanged — cookie sign-out still works.

**Contract**: No changes required unless redirect target should become `/auth/signin` (optional improvement).

#### 8. Home page touch-up (optional minimal)

**File**: `src/pages/index.astro`

**Intent**: Replace deploy-test placeholder with child-friendly entry pointing to signin/signup or practice if logged in.

**Contract**: Brief welcome + CTA links — keep scope minimal; full redesign is out of scope.

### Success Criteria:

#### Automated Verification:

- Deleted files no longer imported anywhere (`npm run lint` catches dangling imports)
- `npm run lint` passes
- `npm run build` passes

#### Manual Verification:

- Signin with correct username + pictures → `/practice` shows correct avatar and username
- Signin with wrong pictures → generic error, no session
- Signin with unknown username → same generic error (indistinguishable)
- Unauthenticated `/practice` → redirect to `/auth/signin`
- Sign out → session cleared, `/practice` redirects to signin
- Full loop: signup → practice → signout → signin → practice
- Topbar reflects auth state correctly

**Implementation Note**: After completing this phase and all automated verification passes, pause here for manual confirmation from the human that the manual testing was successful before proceeding to the next phase.

---

## Testing Strategy

### Unit Tests:

- No app test runner configured. Auth helper logic (canonical triple, synthetic email) is thin enough to verify via manual smoke and lint/typecheck.

### Integration Tests:

- Manual full auth loop against local Supabase (`npx supabase start`, `db reset`, `npm run dev`).
- Verify `child_profiles` row after signup in Studio.

### Manual Testing Steps:

1. Start local Supabase + dev server with all env vars set (anon key, service role key, AUTH_PEPPER).
2. Signup: pick username `testkid1`, three pictures, avatar → confirm `/practice` loads.
3. Signout → signin with same credentials → `/practice` loads with same avatar.
4. Signin with wrong middle picture → generic error, stay on signin.
5. Attempt signup with taken username → "already taken" error.
6. Visit `/practice` in incognito → redirect to signin.
7. Confirm deleted routes 404: `/dashboard`, `/auth/confirm-email`.

## Performance Considerations

- Catalog SVGs are small static assets — no lazy-loading needed for 24 files.
- Login does one service-role DB lookup + one bcrypt compare + one `signInWithPassword` — well under 1s at MVP scale.
- bcrypt cost factor 10 is appropriate for low-frequency child login; don't increase without cause.
- **Workers CPU budget:** bcrypt cost 10 is ~50–80ms of CPU per hash/verify. This fits Cloudflare Workers paid CPU limits but exceeds the free plan's 10ms CPU cap (which would abort the request). `nodejs_compat` is enabled (`wrangler.jsonc`), so `bcryptjs` runs; confirm the deploy plan targets a paid CPU tier before relying on cost 10. Document this assumption in `context/deployment/deploy-plan.md`.

## Migration Notes

- **No new DB migrations** — F-01 schema is sufficient.
- **New env vars required for runtime:** `SUPABASE_SERVICE_ROLE_KEY`, `AUTH_PEPPER`. Add to `.dev.vars`, Cloudflare secrets, and document in README/deploy-plan. CI build does not need service role (optional secrets).
- **Hosted Supabase Auth:** Disable email confirmation before child signup works in production. Local `supabase/config.toml` already has `enable_confirmations = false`.
- **AUTH_PEPPER stability:** Changing `AUTH_PEPPER` invalidates all internal auth passwords — existing users cannot log in. Treat as immutable per environment.
- **Email auth removal:** Any existing starter email/password test accounts become unreachable — acceptable for greenfield numcio MVP.

## References

- PRD FR-001–003: `context/foundation/prd.md`
- Roadmap S-01: `context/foundation/roadmap.md`
- F-01 schema plan: `context/changes/child-domain-schema/plan.md`
- F-01 impl review (password_hash note): `context/changes/child-domain-schema/reviews/impl-review.md`
- Starter auth pattern: `src/pages/api/auth/signin.ts`, `src/components/auth/FormField.tsx`
- Seed slugs: `supabase/seed.sql`

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles.

### Phase 1: Auth Foundation

#### Automated

- [x] 1.1 `npm install` succeeds with bcryptjs and zod — 5520397
- [x] 1.2 `npm run lint` passes — 5520397
- [x] 1.3 `npm run build` passes — 5520397

#### Manual

- [x] 1.4 Hash/verify round-trip works locally — 5520397
- [x] 1.5 `createAdminClient()` connects with local service role key — 5520397

### Phase 2: Catalog Assets

#### Automated

- [x] 2.1 All 24 SVG files exist at expected paths — f19d492
- [x] 2.2 `npm run lint` passes — f19d492
- [x] 2.3 `npm run build` passes — f19d492

#### Manual

- [x] 2.4 SVGs render crisply at 48px and 64px in browser — f19d492
- [x] 2.5 Every seed slug has a matching SVG file — f19d492

### Phase 3: Child Signup

#### Automated

- [x] 3.1 `npm run lint` passes — 88dcf34
- [x] 3.2 `npm run build` passes — 88dcf34

#### Manual

- [x] 3.3 Signup page loads all catalog images — 88dcf34
- [x] 3.4 Valid signup creates profile and redirects to `/practice` — 88dcf34
- [x] 3.5 Duplicate username shows error — 88dcf34
- [x] 3.6 Tampered slug rejected server-side — 88dcf34
- [x] 3.7 `child_profiles` row correct in Studio — 88dcf34

### Phase 4: Child Login + Cleanup

#### Automated

- [x] 4.1 No dangling imports from deleted files — 52fc2ac
- [x] 4.2 `npm run lint` passes — 52fc2ac
- [x] 4.3 `npm run build` passes — 52fc2ac

#### Manual

- [x] 4.4 Correct signin lands on `/practice` with avatar and username — 52fc2ac
- [x] 4.5 Wrong pictures show generic error — 52fc2ac
- [x] 4.6 Unknown username shows same generic error — 52fc2ac
- [x] 4.7 Unauthenticated `/practice` redirects to signin — 52fc2ac
- [x] 4.8 Signout clears session — 52fc2ac
- [x] 4.9 Full signup → practice → signout → signin loop works — 52fc2ac
- [x] 4.10 Topbar reflects auth state — 52fc2ac
- [x] 4.11 `/dashboard` and `/auth/confirm-email` return 404 — 52fc2ac
