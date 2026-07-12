<!-- IMPL-REVIEW-REPORT -->
# Implementation Review: Child Domain Schema (F-01)

- **Plan**: context/changes/child-domain-schema/plan.md
- **Scope**: All 3 phases (full plan)
- **Date**: 2026-06-28
- **Verdict**: NEEDS ATTENTION
- **Findings**: 0 critical, 2 warnings, 3 observations

## Verdicts

| Dimension | Verdict |
|-----------|---------|
| Plan Adherence | PASS |
| Scope Discipline | PASS |
| Safety & Quality | WARNING |
| Architecture | PASS |
| Pattern Consistency | WARNING |
| Success Criteria | WARNING |

Notes: Schema, RLS, seed, and types match the plan precisely. The two load-bearing
details — anon SELECT on `password_images`/`avatars` and `child_profiles` INSERT
(`id = auth.uid()`) — are implemented exactly. All six tables, constraints, the
`(child_id, completed_at DESC)` index, and the no-DELETE-policy decision match the
contract. Seed has 18/6/1/25 rows with idempotent `ON CONFLICT DO NOTHING`. Scope
guardrails fully respected (no auth/UI/service code, no extra tables). Docker-dependent
checks (`supabase db reset`, `db:types`, row counts) verified by inspection. The
change's own files lint clean; `npm run lint` overall fails only on the out-of-scope
`10x-cli/` submodule (F3).

## Findings

### F1 — child_profiles.updated_at never refreshes

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: supabase/migrations/20260627120000_child_domain_schema.sql:59
- **Detail**: `updated_at` has `DEFAULT now()` but no trigger to bump it on UPDATE. The `child_profiles` UPDATE policy exists (L76-81), so S-01 will update rows, but `updated_at` will silently stay at insert time forever unless the app sets it manually. Latent "last modified" bug the moment the column is used.
- **Fix**: Add a `moddatetime` trigger (enable extension + attach BEFORE UPDATE on `child_profiles`), or drop `updated_at` until S-01 needs it.
- **Decision**: FIXED — added `moddatetime` extension + `child_profiles_set_updated_at` BEFORE UPDATE trigger to the migration.

### F2 — Generated database.types.ts not prettier-ignored

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Pattern Consistency
- **Location**: eslint.config.js:72 (+ missing .prettierignore)
- **Detail**: Phase 3 correctly ESLint-ignored `src/lib/database.types.ts`, but `npm run format` is `prettier --write .` and no `.prettierignore` exists. Running format reformats the generated file, producing noisy diffs that diverge from `npm run db:types` output on every regeneration.
- **Fix**: Create `.prettierignore` with `src/lib/database.types.ts`.
- **Decision**: FIXED — created `.prettierignore` (generated types + dist/.astro/node_modules).

### F3 — `npm run lint` fails locally on 10x-cli submodule

- **Severity**: 🔍 OBSERVATION
- **Impact**: 🔎 MEDIUM — real tradeoff; pause to reason through it
- **Dimension**: Success Criteria
- **Location**: eslint.config.js / package.json:11
- **Detail**: `npm run lint` (`eslint .`) exits 1 with 4098 errors — ALL in the `10x-cli/` submodule (67 TS files, course tooling); ZERO in this change's `src/`/`supabase/` files, which are fully lint-clean (`src/types.ts` exits 0). `eslint.config.js` uses `includeIgnoreFile(.gitignore)`, and `10x-cli` is in neither `.gitignore` nor an eslint ignore, so a populated local submodule gets linted. CI is unaffected (checkout doesn't fetch submodules), which is why criterion 3.4 was marked passing. Not caused by this change, but the documented verify command fails in a fresh local clone.
- **Fix**: Add `"10x-cli/"` to the eslint ignores block (AGENTS.md declares 10x-cli course tooling, not app runtime). Optional repo hygiene, outside this change's strict scope.
- **Decision**: SKIPPED — out of this change's scope; CI unaffected.

### F4 — Operand/sum integrity enforced only at seed time

- **Severity**: 🔍 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: supabase/migrations/20260627120000_child_domain_schema.sql:105-111
- **Detail**: `practice_problems` has no DB CHECK for `operand_a >= 0`, `operand_b >= 0`, or `operand_a + operand_b <= max_operand`. The plan explicitly defers this to seed time, so by-design, not drift. Seed (25 rows) satisfies all bounds. Flagged only because service-role/future writes could insert invalid pairs.
- **Fix**: Optional — add `CHECK (operand_a >= 0 AND operand_b >= 0)` if DB-level guarantees become desirable later.
- **Decision**: SKIPPED — deferred to seed time by design, as the plan specifies.

### F5 — password_hash is row-readable by the owning session

- **Severity**: 🔍 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: supabase/migrations/20260627120000_child_domain_schema.sql:64-68
- **Detail**: `child_profiles` SELECT (`id = auth.uid()`) returns all columns including `password_hash`; RLS is row-level, not column-level. Correct for this slice, but a note for S-01: never select `password_hash` into the browser — query specific columns server-side.
- **Fix**: No change in F-01. Handle in S-01 by selecting explicit columns (e.g. `select('username, avatar_id')`) server-side.
- **Decision**: SKIPPED — correct by design for this slice; carry the note into S-01.
