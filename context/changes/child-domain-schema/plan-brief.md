# Child Domain Schema — Plan Brief

> Full plan: `context/changes/child-domain-schema/plan.md`

## What & Why

numcio needs a database foundation before child signup (S-01) or practice sessions (S-02) can be built. F-01 lands the minimal Supabase schema: child profiles linked to Supabase Auth, picture-password image catalog, static avatars, a seeded addition-up-to-10 practice set, and session history storage — so downstream slices plan against real tables instead of inventing storage mid-feature.

## Starting Point

Supabase CLI is initialized but there are zero migrations, no seed file, no domain tables, and no TypeScript types. The app uses Supabase Auth with email/password only (`src/lib/supabase.ts`, `src/middleware.ts`). RLS is not configured anywhere.

## Desired End State

Running `npx supabase db reset` creates six RLS-protected tables with seed data and generates TypeScript types. S-01 can implement username + picture-password signup against `child_profiles` and catalogs. S-02 can load the addition-up-to-10 problem set and persist session results for the last-session summary.

## Key Decisions Made

| Decision | Choice | Why (1 sentence) | Source |
|---|---|---|---|
| Auth integration | `child_profiles` linked to `auth.users` | Reuses existing SSR cookie sessions and middleware `auth.uid()` for RLS | Plan |
| Picture password storage | Single `password_hash` of ordered triple | Standard secret storage; S-01 handles hash/compare | Plan |
| Practice set modeling | `practice_sets` + `practice_problems` tables | Normalized; S-02 queries problems by set; extensible | Plan |
| Session storage | Full `practice_sessions` history | FR-008 via latest row; supports future retention metrics | Plan |
| Avatar storage | `avatars` lookup table + FK | Referential integrity for signup UI choices | Plan |
| RLS strategy | Per-table policies; child owns profile + sessions | Matches repo convention; defense in depth | Plan |
| TypeScript types | `supabase gen types` + `src/types.ts` aliases | Type-safe queries from day one | Plan |
| F-01 scope | Schema + seed + types only | Clean foundation slice; no app code | Plan |

## Scope

**In scope:**
- SQL migration: 6 tables, indexes, RLS policies
- Seed: 18 password images, 6 avatars, 1 practice set with 20–30 problems
- `npm run db:types` script, `src/lib/database.types.ts`, `src/types.ts`

**Out of scope:**
- Auth UI/routes, password hashing logic, practice session UI
- Per-answer history, streak storage, parent/admin roles
- Hosted Supabase push (local verification only in this slice)

## Architecture / Approach

```
auth.users (Supabase Auth, synthetic email in S-01)
    └── child_profiles (username, password_hash, avatar_id)
            └── practice_sessions (score, duration, completed_at)
                    └── practice_sets ← practice_problems

password_images (fruit/animal/food catalog, anon-readable)
avatars (static choices, anon-readable)
```

Single forward migration for schema + RLS, separate seed file, then generated types. Catalog tables allow anon SELECT so signup UI works before auth session exists.

## Phases at a Glance

| Phase | What it delivers | Key risk |
|---|---|---|
| 1. Schema & RLS | Six tables with policies | Missing anon SELECT on catalogs blocks S-01 signup |
| 2. Seed data | Images, avatars, addition-up-to-10 problems | Duplicate or invalid problem pairs |
| 3. TypeScript types | Generated + domain aliases | Local Supabase must be running for gen |

**Prerequisites:** Docker for local Supabase (`npx supabase start`)
**Estimated effort:** ~1 session across 3 phases

## Open Risks & Assumptions

- S-01 owns synthetic email format and hash algorithm — F-01 only provides columns
- Hosted migration push is deferred; production deploy requires separate step per deploy-plan
- No automated RLS integration tests — manual Studio verification in Phase 1

## Success Criteria (Summary)

- `npx supabase db reset` applies migrations and seed cleanly
- All six tables exist with correct RLS policies
- TypeScript types generated and lint passes
- S-01 and S-02 can plan against committed schema without inventing new tables
