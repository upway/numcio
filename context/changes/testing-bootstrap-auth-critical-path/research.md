---
date: 2026-07-12T13:30:00+02:00
researcher: Cursor Agent
git_commit: 8b2d6d0672fda4f7b2362ca585c3ba666d7e8052
branch: main
repository: numcio
topic: "Phase 1 test rollout — bootstrap Vitest and protect auth critical path (risks #1, #3, #7)"
tags: [research, codebase, vitest, auth, rls, picture-password, testing]
status: complete
last_updated: 2026-07-12
last_updated_by: Cursor Agent
---

# Research: Bootstrap + auth critical path test rollout (Phase 1)

**Date**: 2026-07-12T13:30:00+02:00
**Researcher**: Cursor Agent
**Git Commit**: 8b2d6d0672fda4f7b2362ca585c3ba666d7e8052
**Branch**: main
**Repository**: numcio

## Research Question

Where do failures for test-plan risks #1 (child signup/login on mobile), #3 (cross-user session ownership), and #7 (picture-password brute-force/enumeration) live in the codebase — and what test infrastructure must be bootstrapped to protect them?

## Summary

The app has **zero test infrastructure** today (no Vitest, MSW, or test files; CI runs lint + build only). Phase 1 is a greenfield bootstrap.

**Risk #1 (mobile auth):** Auth UI uses viewport meta, `max-w-md` card layout, and 44px touch targets. Signup/login are standard HTML form POSTs. Mobile layout smoke is Phase 3; Phase 1 can protect validation schemas and API redirect contracts.

**Risk #3 (cross-user session):** `/api/practice/complete` binds `child_id` to `user.id` from the Supabase cookie session; RLS policy `practice_sessions_insert_own` enforces `child_id = auth.uid()`. Middleware only resolves identity — it does not gate API routes or enforce row ownership. Integration tests must hit **real local Supabase with RLS**, not mocked clients.

**Risk #7 (enumeration/brute-force):** Sign-in returns the same generic message (`"Hmm, that didn't work. Try again."`) for unknown username and wrong picture sequence via redirect query param. Sign-up **does** reveal username availability (`"That name is already taken. Pick another."`). No rate limiting exists. A timing side channel (bcrypt only runs for existing users) was noted in S-01 impl review and explicitly skipped.

## Detailed Findings

### Test infrastructure baseline

- `package.json` has no `test` script and no Vitest/MSW devDependencies.
- No `vitest.config.*`, no `*.test.*` files, no `__tests__/` directories.
- CI (`.github/workflows/ci.yml`) runs `astro sync`, lint, build — no test step (Phase 4 adds CI gates).
- `astro.config.mjs` declares four server secrets (`SUPABASE_URL`, `SUPABASE_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `AUTH_PEPPER`) that tests must stub.
- `bcryptjs` has special SSR handling (`exclude` + `noExternal`) — Vitest config should mirror this.

### Auth API routes and validation (risks #1, #7)

| File | Role |
|------|------|
| `src/pages/api/auth/signin.ts` | POST login — generic errors, redirect-based |
| `src/pages/api/auth/signup.ts` | POST signup — distinct messages per failure type |
| `src/pages/api/auth/signout.ts` | POST logout |
| `src/lib/validators/child-auth.ts` | Zod schemas for username, slugs, signup/signin |
| `src/lib/child-auth.ts` | Picture-password hash/verify, username lookup (service role) |
| `src/components/auth/*.tsx` | Client validation + picture picker UI |
| `src/pages/auth/signin.astro`, `signup.astro` | Server error display via `?error=` query param |

**Sign-in error contract** (`signin.ts:15,30-31,44-50`):

- Unknown username → `GENERIC_ERROR`
- Wrong picture sequence → same `GENERIC_ERROR`
- Zod validation failure → same `GENERIC_ERROR` (specific zod text discarded)
- Response shape: **302 redirect** with `?error=<url-encoded message>`, not JSON

**Sign-up enumeration gap** (`signup.ts:67-73`):

- Duplicate username returns `"That name is already taken. Pick another."` — intentional per comment at line 67.

**Rate limiting:** Absent across `src/`. Deferred in archived S-01 plan.

**Mobile UI anchors** (risk #1 layout, Phase 3 smoke territory):

- `Layout.astro:17` — viewport meta
- `signin.astro` / `signup.astro` — `max-w-md`, `p-4` centered card
- `ImagePickerGrid.tsx:49` — `min-h-[44px]` touch targets
- `ImagePickerGrid.tsx:36` — 3-column grid per picture row

### Session ownership and RLS (risk #3)

| File | Role |
|------|------|
| `src/pages/api/practice/complete.ts` | POST session completion — auth + insert |
| `supabase/migrations/20260627120000_child_domain_schema.sql` | `practice_sessions` table + RLS |
| `src/lib/supabase.ts` | SSR cookie client (anon key, RLS applies) |
| `src/middleware.ts` | Resolves `context.locals.user` only — no route gating |

**API ownership** (`complete.ts:35-40,56-65`):

- 401 if `getUser()` returns no user
- Insert sets `child_id: user.id` — no `child_id` in request schema
- Request body: only `practice_set_id`, `score`, `duration_seconds`

**RLS policies** (migration `20260627120000_child_domain_schema.sql:146-156`):

```sql
-- SELECT: child_id = auth.uid()
-- INSERT with check: child_id = auth.uid()
```

`child_profiles.id` references `auth.users.id` (migration line 54-55), so `auth.uid()` maps directly to child identity.

**Middleware gap:** Test-plan assumption "middleware auth check implies row-level ownership" is **false** here. Middleware proves identity exists; ownership comes from API hardcoding + RLS.

### Recommended test anchors (cost × signal)

**Tier A — unit (no DB):**

- `src/lib/validators/child-auth.ts` — schema messages and rejection shapes
- `src/lib/child-auth.ts` — `canonicalTriple()`, `isAuthPepperConfigured()`, hash/verify round-trip

**Tier B — API integration (Container API + local Supabase):**

- `src/pages/api/auth/signin.ts` — redirect `Location` + decoded `error` param parity (#7)
- `src/pages/api/auth/signup.ts` — validation redirects, uniqueness message
- `src/pages/api/practice/complete.ts` — 401 unauthenticated; insert scoped to session user; RLS blocks cross-user insert with two fixture children (#3)

**Tier C — deferred to later phases:**

- Auth React components / mobile viewport (#1 layout) → Phase 3 smoke
- CI test job → Phase 4
- Guest ephemerality → Phase 2

## Code References

- `src/pages/api/auth/signin.ts:15` — `GENERIC_ERROR` constant
- `src/pages/api/auth/signin.ts:43-50` — username lookup + picture verify both return generic error
- `src/pages/api/auth/signup.ts:72-73` — username-taken message (enumeration on signup)
- `src/lib/validators/child-auth.ts:4-35` — Zod schemas for auth forms
- `src/lib/child-auth.ts:25-37` — canonical triple + bcrypt verify
- `src/pages/api/practice/complete.ts:35-65` — auth check + `child_id: user.id` insert
- `supabase/migrations/20260627120000_child_domain_schema.sql:132-156` — `practice_sessions` + RLS
- `src/middleware.ts:4-16` — user resolution only, no authorization
- `src/lib/supabase.ts:7-24` — SSR client with cookie parsing
- `package.json:5-15` — no test scripts
- `.github/workflows/ci.yml:9-24` — lint + build only
- `astro.config.mjs:10-52` — Vite/SSR config + env schema

## Architecture Insights

1. **Redirect-based auth errors** — signin/signup APIs return 302 redirects, not JSON. Integration tests must assert `Location` header and parse `error` query param, not response body.
2. **Dual-client pattern** — service-role admin client for pre-session username lookup (`child-auth.ts`); anon SSR client for authenticated operations where RLS applies.
3. **RLS is the authorization boundary** — not middleware. Cross-user tests must use real Supabase (local `npx supabase start`) with two seeded children.
4. **Enumeration is partially mitigated** — sign-in message parity is good; sign-up reveals taken usernames; timing side channel and no throttle remain open.
5. **Greenfield test setup** — Vitest via Astro `getViteConfig()`, MSW at HTTP edge only (not for Supabase), Container API for route handlers.

## Historical Context (from prior changes)

- **F-01 `child-domain-schema`** — RLS foundation; manual Studio verification only; no automated RLS tests (`plan-brief.md` open risk).
- **S-01 `child-picture-password-account`** (archived) — generic signin errors designed; rate limiting explicitly deferred; timing enumeration (F8) fix skipped (`reviews/impl-review.md:113-119`).
- **S-02 `addition-practice-session`** (archived) — session complete via cookie SSR client so RLS applies; cross-child isolation tested manually.
- **S-03 `guest-practice-session`** — anon SELECT on practice content only; `practice_sessions` stays authenticated-only; guest ephemerality verified manually in Studio.
- Every auth slice used manual checklists — `testing-bootstrap-auth-critical-path` is the first planned Vitest rollout.

## Related Research

- `context/foundation/test-plan.md` — risk map, phase rollout, anti-patterns (do not mock RLS away)
- `context/changes/child-domain-schema/reviews/impl-review.md` — RLS row-level not column-level
- `context/archive/2026-06-28-child-picture-password-account/reviews/impl-review.md` — timing side channel F8

## Open Questions

1. **Throttle plan for #7** — test plan requires documenting absence of rate limiting and a future throttle plan; no implementation exists. Plan phase should decide: assert current state + document deferral, or implement minimal throttle as part of Phase 1?
2. **Signup username enumeration** — sign-up intentionally reveals taken names. Is Phase 1 scope sign-in only for #7, or should signup enumeration be flagged as accepted MVP risk?
3. **Container API vs direct handler import** — need to verify Astro 6 Container API setup for `output: "server"` + Cloudflare adapter during planning.
4. **Supabase fixture strategy** — seed two children + practice set for integration tests; confirm `db reset` + seed script approach from F-01 plan still applies.
5. **Timing side channel** — S-01 deferred dummy bcrypt on unknown user; include in Phase 1 tests as documented known gap, or fix + test?
