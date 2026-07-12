# Auth security deferrals (test-plan risk #7)

Documented gaps for the bootstrap + auth critical path rollout. Integration tests in this change assert **sign-in** error parity only; the items below remain open by design.

See also: [test-plan risk #7](../../foundation/test-plan.md) — *"Repeated failed logins do not leak whether username exists; no unbounded tries without throttle plan"*.

## Rate limiting

**Status:** Absent in production; deferred post-MVP.

No server-side throttle exists on `POST /api/auth/signin` or `POST /api/auth/signup`. Brute-force against the picture-password keyspace (~216 ordered triples per seed catalog) is unbounded today.

**Reference:** Archived change S-01 (`context/archive/2026-06-28-child-picture-password-account`) explicitly deferred rate limiting in "What We're NOT Doing".

**Future work:** Add per-IP or per-username backoff on sign-in failures; document limits in API error responses; add integration tests once implemented.

## Timing enumeration

**Status:** Known side channel; fix deferred (S-01 F8).

Sign-in returns the same generic error string for unknown username and wrong picture password (`src/pages/api/auth/signin.ts`), but bcrypt runs only when the username exists. An observer may infer account existence from response latency.

**Reference:** `context/archive/2026-06-28-child-picture-password-account/reviews/impl-review.md` (finding F8 — SKIPPED).

**Future work:** Run a dummy `bcrypt.compare` on unknown usernames before returning the generic error; add timing-budget tests if fixed.

## Sign-up enumeration

**Status:** Intentional MVP behavior; out of risk #7 scope.

Sign-up returns `"That name is already taken. Pick another."` when a username is already registered (`src/pages/api/auth/signup.ts`). Usernames are treated as public identifiers.

Risk #7 in the test plan targets **sign-in** parity only. Sign-up enumeration is an accepted product risk until a future auth hardening change.

## Integration test runner (Vitest watch mode)

**Status:** Documented limitation; no code change planned.

`setupIntegration()` caches DB reset + fixture seeding for the Vitest process lifetime (`tests/setup/integration.ts`). **Watch mode** (`vitest` without `run`) reuses that cached state — integration tests may flake or pass with stale data.

**Requirement:** Run integration tests via `npm run test:integration` or `npm run test:run` (one-shot `vitest run`), not interactive watch, when you need a clean local database.
