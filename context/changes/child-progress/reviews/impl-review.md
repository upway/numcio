<!-- IMPL-REVIEW-REPORT -->
# Implementation Review: Child Progress Check

- **Plan**: context/changes/child-progress/plan.md
- **Scope**: Phases 1–3 of 3 (full plan)
- **Date**: 2026-08-03
- **Verdict**: APPROVED
- **Findings**: 0 critical, 2 warnings, 1 observation

## Verdicts

| Dimension | Verdict |
|-----------|---------|
| Plan Adherence | PASS |
| Scope Discipline | WARNING |
| Safety & Quality | WARNING |
| Architecture | PASS |
| Pattern Consistency | WARNING |
| Success Criteria | PASS |

## Findings

### F1 — Null `data` not coalesced before map

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Pattern Consistency
- **Location**: src/lib/practice/list-child-sessions.ts:58
- **Detail**: On success, `mapProgressSessions(data)` passes Supabase `data` which may be null. Sibling call sites use `data ?? []` (`practice.astro`). A null success payload would throw on `.slice` instead of showing the empty state.
- **Fix**: Change to `return mapProgressSessions(data ?? []);`
- **Decision**: FIXED — coalesce inside `mapProgressSessions` (`rows ?? []`) so callers can pass Supabase `data` without tripping `no-unnecessary-condition` on typed non-null `data`

### F2 — Query failures look like “No trips yet!”

- **Severity**: ⚠️ WARNING
- **Impact**: 🔎 MEDIUM — real tradeoff; pause to reason through it
- **Dimension**: Safety & Quality
- **Location**: src/lib/practice/list-child-sessions.ts:54-56
- **Detail**: Plan allowed returning `[]` on query failure so the page can show empty state. That hides real DB/RLS/embed failures from the child and from ops (no Sentry capture). Signup already uses `Sentry.captureException`.
- **Fix A ⭐ Recommended**: Keep empty UX; add `Sentry.captureException(error)` (non-PII) before `return []`.
  - Strength: Matches signup observability; child still sees a safe empty state.
  - Tradeoff: Needs Sentry available on the Workers SSR path for this helper.
  - Confidence: HIGH — captureException already used in API routes.
  - Blind spot: Haven’t verified Workers Sentry init covers this call site in all envs.
- **Fix B**: Leave as documented empty-on-error for v1; revisit when parent/ops surfaces land.
  - Strength: Matches written plan contract; zero new dependency surface.
  - Tradeoff: Blind ops until a kid reports “empty” incorrectly.
  - Confidence: MEDIUM — acceptable for MVP with light traffic.
  - Blind spot: How often embed/RLS errors actually occur in prod.
- **Decision**: FIXED via Fix A

### F3 — Unplanned eslint + seed fixture tweaks

- **Severity**: 💬 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Scope Discipline
- **Location**: eslint.config.js; tests/fixtures/seed-children.ts
- **Detail**: EXTRA vs plan: Astro `no-misused-promises` off (parser crash on frontmatter redirect) and sequential fixture child create (GoTrue flake after db reset). Neither seeds practice sessions; guardrails intact.
- **Fix**: Document as plan addendum / accept as implementation scaffolding — no code revert needed.
- **Decision**: FIXED — documented under plan “Implementation addendum (impl-review)”
