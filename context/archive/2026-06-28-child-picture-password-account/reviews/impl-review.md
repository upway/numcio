<!-- IMPL-REVIEW-REPORT -->
# Implementation Review: Child Picture-Password Account

- **Plan**: context/changes/child-picture-password-account/plan.md
- **Scope**: All 4 phases (complete)
- **Date**: 2026-06-28
- **Verdict**: REJECTED
- **Findings**: 1 critical, 5 warnings, 2 observations

## Verdicts

| Dimension | Verdict |
|-----------|---------|
| Plan Adherence | PASS |
| Scope Discipline | PASS |
| Safety & Quality | FAIL |
| Architecture | PASS |
| Pattern Consistency | WARNING |
| Success Criteria | WARNING |

## What was verified

- `npm run build` — PASS (exit 0).
- `npm run lint` — FAILS (exit 1, 4098 errors) but all errors are under `10x-cli/` (out-of-scope course tooling); `src/` app code lints clean. See F6.
- 23/24 planned items implemented faithfully; all planned deletions landed.
- `password_hash` never reaches browser; admin client server-only and guarded; signin uses single generic error (no enumeration); orphan cleanup present; middleware adds no per-request DB lookup; dual-secret separation clean.

## Findings

### F1 — Internal auth password fails open when AUTH_PEPPER is unset

- **Severity**: ❌ CRITICAL
- **Impact**: 🔎 MEDIUM — real tradeoff; pause to reason through it
- **Dimension**: Safety & Quality
- **Location**: src/lib/child-auth.ts:36
- **Detail**: `deriveInternalPassword` uses `AUTH_PEPPER ?? ""`. The dual-secret model depends on the pepper being a strong secret — the Supabase Auth password is HMAC-SHA256(username) keyed by AUTH_PEPPER, and `signInWithPassword` is accepted directly. If the pepper is missing/empty, the password collapses to HMAC-SHA256(username, ""), derivable by anyone who knows the username and the open-source scheme, allowing the picture password to be bypassed. Code fails OPEN instead of closed. Plan specified pepper min 32 chars (plan:75) but nothing enforces it at env schema (astro.config.mjs:21-22), runtime, or config banner.
- **Fix**: Fail closed — throw/refuse signup & signin when AUTH_PEPPER is unset or < 32 chars instead of defaulting to "". Also add an AUTH_PEPPER row to config-status.ts (src/lib/config-status.ts:19) so the dev banner flags it like the service-role key.
  - Strength: Removes silent-degradation path; turns a critical auth bypass into a loud startup/login error. Mirrors existing service-role-key surfacing in config-status.
  - Tradeoff: Misconfigured env now hard-fails login rather than "working" — the desired behavior for auth.
  - Confidence: HIGH — verified the `?? ""` default and that signInWithPassword is the only gate after picture verify.
  - Blind spot: Whether any CI/preview env intentionally runs without a pepper and relies on the soft default.
- **Decision**: FIXED — deriveInternalPassword now throws when AUTH_PEPPER is unset or < 32 chars; signup/signin guard with isAuthPepperConfigured(); AUTH_PEPPER row added to config-status.ts.

### F2 — Supabase query errors unchecked in signup

- **Severity**: ⚠️ WARNING
- **Impact**: 🔎 MEDIUM — real tradeoff; pause to reason through it
- **Dimension**: Safety & Quality (Reliability)
- **Location**: src/pages/api/auth/signup.ts:37-59
- **Detail**: avatarRes.error, imagesRes.error, and existing.error are never inspected — only `.data`. A transient DB failure reads as "avatar not found" / "username available", so a failed uniqueness check can fall through to signUp() and create an auth user (then rely on the UNIQUE constraint + orphan cleanup, see F3). Errors silently misread.
- **Fix**: Branch on `error` from each admin query; on error redirect with a generic "try again" message before creating any auth user.
- **Decision**: FIXED — added error checks on avatarRes/imagesRes and existing before any account creation.

### F3 — Orphan-cleanup deleteUser result is ignored

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality (Reliability)
- **Location**: src/pages/api/auth/signup.ts:81
- **Detail**: On profile-insert failure the orphan auth.users row is deleted via admin.auth.admin.deleteUser, but its return value isn't checked. If the delete fails, an orphan remains and permanently blocks reuse of that username/synthetic email — the exact lockout the cleanup exists to prevent (plan:49).
- **Fix**: Capture the deleteUser result and log on failure (optionally retry).
- **Decision**: FIXED — deleteUser result captured; cleanup failure logged with userId.

### F4 — Signin skips catalog validation; slug schema has no max length

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: src/pages/api/auth/signin.ts:20-50 · src/lib/validators/child-auth.ts:10-16
- **Detail**: Signup validates slugs against password_images + category server-side (signup.ts:37-53); signin only runs Zod, and slugSchema is `min(1)` with no max(). Tampered/oversized slugs reach verifyPicturePassword (bcrypt). Can't bypass the hash, but wastes CPU and skips parity with signup.
- **Fix**: Add `.max(64)` to slugSchema; bcrypt-compare already rejects bad triples, so catalog re-validation on signin is optional but consistent with signup.
- **Decision**: FIXED — added .max(64) to shared slugSchema (applies to both signup and signin).

### F5 — signout API route missing `export const prerender = false`

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Pattern Consistency
- **Location**: src/pages/api/auth/signout.ts:1-10
- **Detail**: CLAUDE.md requires API routes to export `const prerender = false`; signup.ts and signin.ts both do, signout.ts does not. Works today under full SSR but violates the documented convention.
- **Fix**: Add `export const prerender = false;` to signout.ts.
- **Decision**: FIXED — added export const prerender = false to signout.ts.

### F6 — Success criterion "npm run lint passes" is checked but fails

- **Severity**: ⚠️ WARNING
- **Impact**: 🔎 MEDIUM — real tradeoff; pause to reason through it
- **Dimension**: Success Criteria
- **Location**: plan.md Progress 1.2/2.2/3.1/4.2 · package.json:11
- **Detail**: `npm run lint` (= `eslint .`) exits 1 with 4098 errors — ALL in `10x-cli/` (course tooling with its own toolchain; errors are unresolved vitest types, not real defects). The app's `src/` lints completely clean (0 errors). `npm run build` passes. The literal command behind four checked [x] success criteria does not pass — boxes were marked against the clean app subset, not the repo-wide command. AGENTS.md notes 10x-cli is out-of-scope tooling.
- **Fix A ⭐ Recommended**: Exclude 10x-cli from the app lint scope (add to eslint ignores or scope the script to src/) so `npm run lint` reflects app health and the criterion is honestly green.
  - Strength: Makes the documented criterion true; 10x-cli has its own test toolchain and shouldn't gate app commits/CI.
  - Tradeoff: 10x-cli loses repo-root lint coverage (it lints itself).
  - Confidence: HIGH — confirmed every error is under 10x-cli/, none in src/.
  - Blind spot: Whether CI intentionally lints 10x-cli at the repo root.
- **Fix B**: Leave as-is and annotate the criterion as "src/ lints clean".
  - Strength: No config churn.
  - Tradeoff: `npm run lint` stays red; CI lint step (ci.yml) likely fails repo-wide.
  - Confidence: MED — depends on how CI invokes lint.
  - Blind spot: CI behavior not run here.
- **Decision**: SKIPPED

### F7 — Inline catalog/DTO types instead of src/types.ts

- **Severity**: 🔵 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Pattern Consistency
- **Location**: src/pages/auth/signup.astro:10-11 · signin.astro:10 · src/lib/validators/child-auth.ts:37-38
- **Detail**: Pages declare inline `{ id, slug, label, category }[]` and DTO types (ChildSignUpInput/ChildSignInInput) live in validators rather than src/types.ts, against the "shared types in types.ts" convention.
- **Fix**: Reuse PasswordImage/Avatar from src/types.ts; optionally move DTOs.
- **Decision**: SKIPPED

### F8 — Login timing may leak username existence

- **Severity**: 🔵 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: src/pages/api/auth/signin.ts:42-50
- **Detail**: Unknown username returns before bcrypt; wrong password runs bcrypt. Error text is identical (good — no enumeration via message), but the timing difference is observable. Brute-force is also relevant given the small keyspace (~216 ordered triples per seed), though rate limiting is explicitly deferred in "What We're NOT Doing".
- **Fix**: Optionally run a dummy bcrypt.compare when the user isn't found.
- **Decision**: SKIPPED
