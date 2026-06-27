# Child Domain Schema Implementation Plan

## Overview

Land the minimal Supabase domain schema for numcio (roadmap F-01): child profiles linked to `auth.users`, picture-password image catalog, static avatars, a seeded addition-up-to-10 practice set with problems, and full session history — with RLS policies and generated TypeScript types. No application code, API routes, or auth UI changes in this slice; S-01 and S-02 consume these tables.

## Current State Analysis

- Supabase CLI is initialized (`supabase/config.toml`, `project_id = "numcio"`, PG 17) but **`supabase/migrations/` does not exist** — zero domain tables.
- SSR Supabase client is wired (`src/lib/supabase.ts`) with cookie sessions; middleware resolves `auth.users` via `getUser()` (`src/middleware.ts`).
- Starter auth is email/password only — not the child picture-password model from the PRD. F-01 prepares storage; S-01 replaces the auth flow.
- `supabase/seed.sql` is referenced in config but **missing**. No `src/types.ts` or generated database types.
- Repo convention (`CLAUDE.md`): migrations in `YYYYMMDDHHmmss_short_description.sql`, RLS on all new tables, domain types in `src/types.ts`.

## Desired End State

After this plan completes:

1. `npx supabase db reset` applies migrations and seed without error.
2. Six domain tables exist in `public`: `password_images`, `avatars`, `child_profiles`, `practice_sets`, `practice_problems`, `practice_sessions`.
3. RLS is enabled on every table with policies matching the access model (child owns profile + sessions; catalogs readable during signup; practice data readable when authenticated).
4. Seed data includes picture-password images (3 categories), static avatars, one `addition-up-to-10` practice set with problems, ready for S-02.
5. `src/lib/database.types.ts` is generated from the local schema; `src/types.ts` exports domain-friendly type aliases.
6. CI lint still passes (no broken imports from new type files).

### Key Discoveries:

- `child_profiles.id` must equal `auth.users.id` so existing middleware `auth.uid()` works for RLS without custom session logic.
- Picture-password images and avatars need **anon-readable** SELECT policies — signup UI in S-01 runs before an auth session exists.
- Practice sets/problems can remain **authenticated-only** — selection happens after login (US-01 step 3).
- `@supabase/supabase-js` is already a dependency; `supabase` CLI is in devDependencies — no new packages required.

## What We're NOT Doing

- Replacing email/password auth routes or UI (S-01: `child-picture-password-account`)
- Implementing signup/login, password hashing, or session creation logic (S-01)
- Building practice session UI, timer, or streak rewards (S-02: `addition-practice-session`)
- Storing per-answer history or streak state (runtime-only in S-02)
- Parent/admin roles, email collection, or parent dashboard tables
- Subtraction/multiplication practice sets
- Application-level query helpers in `src/lib/services/`
- Remote/hosted Supabase migration push (local verification only; deploy-plan covers hosted separately)

## Implementation Approach

Three sequential phases: schema + RLS first, then seed data, then TypeScript types. Splitting schema from seed keeps migration review clean and lets seed be re-run independently via `db reset`.

Auth integration uses a **linked profile** pattern: `child_profiles.id` is a FK to `auth.users(id)`. S-01 will create `auth.users` with a synthetic email (`{username}@numcio.local`) and insert the matching profile row. Picture password is stored as a single `password_hash` (bcrypt/argon2 of canonical triple like `apple|dog|pizza`); hash algorithm choice is S-01's concern — F-01 only provides the column.

## Critical Implementation Details

**RLS timing for signup catalogs:** `password_images` and `avatars` policies must grant SELECT to the `anon` role, not only `authenticated`. Without this, S-01 signup pages cannot load image choices before account creation.

**child_profiles INSERT policy:** Allow INSERT where `id = auth.uid()` for the `authenticated` role — covers the post-`signUp()` moment when S-01 inserts the profile row in the same request flow.

## Phase 1: Schema & RLS Migration

### Overview

Create all domain tables, indexes, and RLS policies in a single forward migration.

### Changes Required:

#### 1. Initial domain schema migration

**File**: `supabase/migrations/20260627120000_child_domain_schema.sql`

**Intent**: Create the six domain tables with constraints and indexes, enable RLS on each, and add granular per-operation policies so child data is isolated and catalogs are readable at the right auth stages.

**Contract**:

Tables and columns:

| Table | Key columns | Notes |
|---|---|---|
| `password_images` | `id smallserial PK`, `category text`, `slug text UNIQUE`, `label text` | `category` CHECK IN (`fruit`, `animal`, `food`) |
| `avatars` | `id smallserial PK`, `slug text UNIQUE`, `label text` | Static avatar choices |
| `child_profiles` | `id uuid PK REFERENCES auth.users(id) ON DELETE CASCADE`, `username text UNIQUE NOT NULL`, `password_hash text NOT NULL`, `avatar_id smallint REFERENCES avatars(id) NOT NULL`, `created_at`, `updated_at` | `id` = `auth.users.id` |
| `practice_sets` | `id uuid PK`, `slug text UNIQUE`, `title text`, `operation text DEFAULT 'addition'`, `max_operand smallint DEFAULT 10` | MVP: addition only |
| `practice_problems` | `id uuid PK`, `practice_set_id uuid FK`, `operand_a smallint`, `operand_b smallint` | UNIQUE (`practice_set_id`, `operand_a`, `operand_b`); both operands ≤ set's `max_operand` enforced at seed time |
| `practice_sessions` | `id uuid PK`, `child_id uuid FK → child_profiles`, `practice_set_id uuid FK`, `score smallint CHECK (>= 0)`, `duration_seconds integer CHECK (> 0)`, `completed_at timestamptz` | Index on (`child_id`, `completed_at DESC`) for last-session query |

RLS policies (enable RLS on all six tables):

| Table | anon | authenticated |
|---|---|---|
| `password_images` | SELECT | SELECT |
| `avatars` | SELECT | SELECT |
| `practice_sets` | — | SELECT |
| `practice_problems` | — | SELECT |
| `child_profiles` | — | SELECT/INSERT/UPDATE own (`id = auth.uid()`) |
| `practice_sessions` | — | SELECT/INSERT own (`child_id = auth.uid()`) |

No DELETE policies in MVP — flat child-only model, no account deletion flow yet.

### Success Criteria:

#### Automated Verification:

- Migration file exists at `supabase/migrations/20260627120000_child_domain_schema.sql`
- `npx supabase db reset` completes without SQL errors (requires Docker + local Supabase)
- All six tables visible: `npx supabase db execute --local -c "\dt public.*"` (or verify via Studio)

#### Manual Verification:

- Supabase Studio shows RLS enabled (shield icon) on all six tables
- Policy list matches the contract above for each table
- `\d child_profiles` confirms FK to `auth.users(id)`

**Implementation Note**: After completing this phase and all automated verification passes, pause here for manual confirmation from the human that the manual testing was successful before proceeding to the next phase.

---

## Phase 2: Seed Data

### Overview

Populate catalog and practice data so S-01 signup UI and S-02 practice flow have real rows to query.

### Changes Required:

#### 1. Seed file

**File**: `supabase/seed.sql`

**Intent**: Insert reference data for picture-password images, avatars, and the MVP addition practice set with a representative problem set.

**Contract**:

- **`password_images`**: 6 slugs per category (18 rows total). Categories: `fruit`, `animal`, `food`. Slugs are lowercase, URL-safe (e.g., `apple`, `banana`, `dog`, `cat`, `pizza`, `bread`). Each row has a child-friendly `label`.
- **`avatars`**: 6 static choices with distinct slugs (e.g., `rocket`, `star`, `dino`, `cat`, `robot`, `rainbow`) and display labels.
- **`practice_sets`**: One row — slug `addition-up-to-10`, title "Addition up to 10", operation `addition`, max_operand `10`.
- **`practice_problems`**: 20–30 unique addition pairs where `operand_a + operand_b ≤ 10` and both operands ≥ 0. Cover a spread of sums (include 0+0, 5+5, 1+9, etc.). No duplicate pairs within the set.

Use `INSERT ... ON CONFLICT DO NOTHING` or deterministic IDs so re-seeding via `db reset` is idempotent.

### Success Criteria:

#### Automated Verification:

- `supabase/seed.sql` exists
- `npx supabase db reset` completes without seed errors
- Row counts: `password_images` = 18, `avatars` = 6, `practice_sets` = 1, `practice_problems` BETWEEN 20 AND 30

#### Manual Verification:

- Supabase Studio shows seeded rows with expected slugs and labels
- `addition-up-to-10` practice set has no duplicate (operand_a, operand_b) pairs
- All practice problems satisfy `operand_a + operand_b <= 10`

**Implementation Note**: After completing this phase and all automated verification passes, pause here for manual confirmation from the human that the manual testing was successful before proceeding to the next phase.

---

## Phase 3: TypeScript Types

### Overview

Generate Supabase database types from the local schema and add hand-written domain aliases for downstream slices.

### Changes Required:

#### 1. npm script for type generation

**File**: `package.json`

**Intent**: Add a repeatable command to regenerate types after schema changes.

**Contract**: New script `"db:types": "supabase gen types typescript --local > src/lib/database.types.ts"`

#### 2. Generated database types

**File**: `src/lib/database.types.ts`

**Intent**: Commit the generated `Database` type reflecting all six tables so queries are type-safe from S-01 onward.

**Contract**: File exports `Database`, `Tables`, `TablesInsert`, `TablesUpdate` types for `public` schema tables. Generated by running `npm run db:types` against a running local Supabase instance with migrations applied.

#### 3. Domain type aliases

**File**: `src/types.ts`

**Intent**: Provide ergonomic entity aliases consumed by S-01/S-02 without importing generated internals everywhere.

**Contract**: Re-export or alias at minimum:

- `ChildProfile`, `ChildProfileInsert`
- `PasswordImage`, `Avatar`
- `PracticeSet`, `PracticeProblem`
- `PracticeSession`, `PracticeSessionInsert`

Derived from `Tables<"child_profiles">` etc. using the generated `Database` type.

#### 4. ESLint ignore for generated types

**File**: `eslint.config.js`

**Intent**: Prevent strict lint rules from failing on committed generated output.

**Contract**: Add an ignore block for `src/lib/database.types.ts` (standard pattern for Supabase-generated files that are regenerated, not hand-edited).

### Success Criteria:

#### Automated Verification:

- `npm run db:types` succeeds (local Supabase running)
- `src/lib/database.types.ts` exists and references all six table names
- `src/types.ts` exists with domain aliases
- `npm run lint` passes

#### Manual Verification:

- TypeScript recognizes table column names (spot-check: `ChildProfile` has `username`, `password_hash`, `avatar_id`)
- No `@/` import cycles introduced

**Implementation Note**: After completing this phase and all automated verification passes, pause here for manual confirmation from the human that the manual testing was successful before proceeding to the next phase.

---

## Testing Strategy

### Unit Tests:

- No app test runner configured — schema verified via migration apply and row-count queries instead.

### Integration Tests:

- `npx supabase db reset` as end-to-end migration + seed integration test.
- Optional manual RLS check: using Supabase Studio SQL editor with `SET request.jwt.claims` or service-role vs anon key from `npx supabase status`.

### Manual Testing Steps:

1. Run `npx supabase db reset` — confirm clean apply.
2. Open Studio → Table Editor → verify all six tables and seed rows.
3. Authentication → Policies → confirm RLS policies per table.
4. Run `npm run db:types` → confirm generated file matches schema.
5. Run `npm run lint` → confirm no regressions.

## Performance Considerations

Negligible at MVP scale (medium user target, single practice set). The `(child_id, completed_at DESC)` index on `practice_sessions` supports FR-008 last-session lookup without table scans. No additional caching or partitioning needed.

## Migration Notes

- Migrations are **forward-only** for MVP. Rollback = restore from Supabase backup or write a down migration manually if needed.
- Worker deploy does **not** revert DB schema — apply migrations to hosted Supabase separately before production deploy (see `context/deployment/deploy-plan.md`).
- `password_hash` column stores the hash only; S-01 chooses bcrypt vs argon2 and canonical triple format.
- Synthetic email pattern `{username}@numcio.local` is an S-01 implementation detail; F-01 only requires `child_profiles.id` FK to `auth.users`.
- **Post-signUp INSERT dependency:** the `child_profiles` INSERT policy (`id = auth.uid()`) requires an authenticated session immediately after `signUp()`. Local `config.toml` sets `enable_confirmations = false`. Hosted Supabase must match (disable email confirmation for synthetic child emails) **or** S-01 must insert the profile via service-role server code or a DB trigger — not client-side authenticated INSERT alone.

## References

- PRD access model: `context/foundation/prd.md` (FR-001, FR-004, FR-008)
- Roadmap F-01: `context/foundation/roadmap.md`
- Migration conventions: `CLAUDE.md`
- Deploy migration notes: `context/deployment/deploy-plan.md`

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles.

### Phase 1: Schema & RLS Migration

#### Automated

- [x] 1.1 Migration file exists at `supabase/migrations/20260627120000_child_domain_schema.sql` — 4b21e98
- [x] 1.2 `npx supabase db reset` completes without SQL errors — 4b21e98
- [x] 1.3 All six tables visible in public schema — 4b21e98

#### Manual

- [x] 1.4 Supabase Studio shows RLS enabled on all six tables — 4b21e98
- [x] 1.5 Policy list matches contract for each table — 4b21e98
- [x] 1.6 `child_profiles` FK to `auth.users(id)` confirmed — 4b21e98

### Phase 2: Seed Data

#### Automated

- [x] 2.1 `supabase/seed.sql` exists — c303194
- [x] 2.2 `npx supabase db reset` completes without seed errors — c303194
- [x] 2.3 Row counts: password_images=18, avatars=6, practice_sets=1, practice_problems 20–30 — c303194

#### Manual

- [x] 2.4 Seeded rows have expected slugs and labels in Studio — c303194
- [x] 2.5 No duplicate problem pairs in addition-up-to-10 set — c303194
- [x] 2.6 All problems satisfy operand_a + operand_b <= 10 — c303194

### Phase 3: TypeScript Types

#### Automated

- [x] 3.1 `npm run db:types` succeeds — f6a50ba
- [x] 3.2 `src/lib/database.types.ts` references all six tables — f6a50ba
- [x] 3.3 `src/types.ts` exists with domain aliases — f6a50ba
- [x] 3.4 `npm run lint` passes — f6a50ba

#### Manual

- [x] 3.5 Domain types expose expected columns (username, password_hash, avatar_id) — f6a50ba
- [x] 3.6 No import cycles introduced — f6a50ba
