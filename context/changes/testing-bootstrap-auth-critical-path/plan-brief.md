# Bootstrap + Auth Critical Path Test Rollout — Plan Brief

> Full plan: `context/changes/testing-bootstrap-auth-critical-path/plan.md`
> Research: `context/changes/testing-bootstrap-auth-critical-path/research.md`

## What & Why

Rollout Phase 1 of the test plan: bootstrap Vitest from zero and protect the auth critical path against risks #1 (child signup/login validation contracts), #3 (cross-user session ownership), and #7 (sign-in enumeration + throttle documentation). Today every auth slice was verified manually — this is the first automated safety net.

## Starting Point

No test runner, scripts, or `*.test.*` files exist. CI runs lint + build only. Auth APIs return 302 redirects (not JSON). Session ownership depends on API hardcoding + Supabase RLS, not middleware. `seed.sql` has catalog data but no test users.

## Desired End State

`npm run test:run` locally runs fast unit tests (no DB) and integration tests (local Supabase) that assert sign-in error parity, signup validation, session-complete 401, and RLS cross-user blocks. Security deferrals (rate limiting, timing channel) are documented. Contributors have fixture helpers and Container test utilities for Phase 2.

## Key Decisions Made

| Decision | Choice | Why (1 sentence) | Source |
| -------- | ------ | ---------------- | ------ |
| #7 enumeration scope | Sign-in only | Sign-in already has message parity; sign-up revealing taken names is intentional MVP | Plan |
| Rate limiting (#7) | Document absence + deferral | Matches S-01 deferral; no throttle code exists to test | Plan |
| Fixture strategy | TypeScript admin helper | Reuses `child-auth.ts` hashing; avoids bcrypt-in-SQL drift | Plan |
| Integration gating | Local-only suite | CI lacks Supabase service and two env vars until Phase 4 | Plan |
| Timing side channel | Document known gap | F8 fix was explicitly skipped in S-01; not blocking Phase 1 | Plan |
| Test runner | Vitest via `getViteConfig()` | Official Astro pattern; inherits alias and env schema | Research |
| API test harness | Astro Container API | Exercises real redirect/cookie wiring vs direct handler import | Research |
| RLS testing | Real local Supabase | Mocking Supabase defeats risk #3 — explicit anti-pattern | Research |

## Scope

**In scope:**

- Vitest bootstrap (`vitest.config.ts`, setup, scripts, `.env.test`)
- Unit tests: `validators/child-auth.ts`, `child-auth.ts` helpers
- Integration fixtures: two seeded children, Container helpers
- API integration: signin, signup, practice/complete
- `deferrals.md` for throttle + timing + signup enumeration note
- Minimal `test-plan.md` §6 cookbook pointers

**Out of scope:**

- CI test job (Phase 4), Playwright smoke (Phase 3)
- Rate limiting implementation, timing channel fix
- Sign-up enumeration fix
- Practice session domain tests (Phase 2)

## Architecture / Approach

```
npm run test:unit  →  Zod validators + child-auth pure helpers (no DB)
npm run test:integration  →  requireSupabase() guard
                          →  db reset + seedTestChildren (admin client)
                          →  AstroContainer.renderToResponse (routeType: endpoint)
                          →  assert Location header / JSON + real RLS
```

Unit tests gate everywhere. Integration tests skip gracefully without local Supabase. MSW reserved for external HTTP only (not Supabase).

## Phases at a Glance

| Phase | What it delivers | Key risk |
| ----- | ---------------- | -------- |
| 1. Test runner bootstrap | Vitest config, env setup, smoke test | bcrypt SSR load in Vitest |
| 2. Unit tests (Tier A) | Validator + helper coverage | Over-mocking bcrypt |
| 3. Fixtures + helpers | Child seeder, Container utils, deferrals doc | Fixture drift from prod auth |
| 4. API integration (Tier B) | Signin/signup/complete tests + cookbook note | Redirect assertion mistakes |

**Prerequisites:** Node 22.14.0, Docker for `npx supabase start`, four env vars in `.env.test`
**Estimated effort:** ~2–3 focused sessions across 4 phases

## Open Risks & Assumptions

- Container API remains `experimental_` — may need adjustment on Astro upgrades
- Integration tests assume `enable_confirmations = false` in local Supabase config
- Developers must run `db reset` before integration suite; stale orphans could block usernames
- CI will not enforce tests until test-plan Phase 4

## Success Criteria (Summary)

- `npm run test:unit` passes without Supabase — fast local feedback
- With Supabase running, sign-in unknown-user and wrong-password errors are byte-identical
- Cross-user `practice_sessions` insert fails under RLS when authenticated as a different child
- Throttle and timing gaps documented in `deferrals.md`
