# Practice Session Domain Test Rollout — Plan Brief

> Full plan: `context/changes/testing-practice-session-domain/plan.md`
> Research: `context/changes/testing-practice-session-domain/research.md`

## What & Why

Phase 2 of the test rollout adds unit and API integration tests protecting practice session risks: mobile-ready session logic (#2 — hooks/timer/rocket, not viewport), streak reward and timer expiry scoring (#4), and guest session ephemerality (#5). Phase 1 bootstrapped Vitest and auth integration; this phase fills the largest untested hot-spot (`src/components/practice` and hooks).

## Starting Point

Vitest runs with `test:unit` scoped to `src/lib` and `test:integration` for API routes. `complete.test.ts` covers 401, authenticated insert, and RLS cross-user block. Practice hooks (`usePracticeSession`, `useSessionTimer`) and `PracticeApp` orchestration have zero tests. Guest completion bypasses API client-side; server enforces via 401 + RLS.

## Desired End State

`npm run test:run` protects streak-at-3, wrong-answer reset, duration floor of 1s, rocket phase boundaries, guest no-DB-row (row-count integration test), and signup CTA without guest id. Cookbook §6.6 documents how to add practice-domain tests. Mobile viewport smoke remains Phase 3.

## Key Decisions Made

| Decision | Choice | Why (1 sentence) | Source |
|----------|--------|------------------|--------|
| Hook testing approach | Extract pure helpers to `src/lib/practice/` | Fits existing `test:unit` scope without adding `@testing-library/react` | Research |
| Mobile risk #2 scope | Unit-test logic only; defer viewport smoke | Cost × signal — layout risks noted for Phase 3 | Test plan |
| Guest ephemerality proof | Row-count integration test + client contract unit test | Defense-in-depth beyond 401 status check | Research |
| Reward edge case | Document current behavior; do not fix | Out of scope for test rollout; avoids product change | Plan |
| Oracle source | Test-plan/PRD behavior, not implementation literals | Prevents tautological tests that green-light bugs | Test plan §1 |

## Scope

**In scope:** Pure function extraction + unit tests; `complete.test.ts` extensions; guest client contract tests; `deferrals.md`; test-plan §6.6 cookbook entry.

**Out of scope:** Playwright/mobile smoke (Phase 3); CI wiring (Phase 4); risk #3 re-test; product fixes for reward UI edge case or hardcoded streak copy.

## Architecture / Approach

Extract scoring, duration clamp, streak-reward eligibility, and guest persistence decisions into `src/lib/practice/` pure functions. Hooks and `PracticeApp` become thin wrappers. Unit tests colocated under `src/lib/practice/*.test.ts`. Integration tests extend Phase 1 patterns (admin row count, `postJson`, `signInChild`). No Supabase mocking.

## Phases at a Glance

| Phase | What it delivers | Key risk |
|-------|------------------|----------|
| 1. Pure domain unit tests | Streak, duration, rocket phase coverage | Extraction changes hook behavior |
| 2. API integration extensions | Guest row-count + validation edges | Requires local Supabase |
| 3. Guest contracts + cookbook | Client-side #5 proofs + §6.6 docs | Signup href drift if not centralized |

**Prerequisites:** Phase 1 complete; local Supabase for integration phases.
**Estimated effort:** ~2 sessions across 3 phases.

## Open Risks & Assumptions

- Extraction refactor must not change observable session behavior — manual smoke on `/practice` after Phase 1.
- Integration tests skip when Supabase unavailable (existing `skipIf` pattern).
- Mobile layout regressions (#2) not caught until Phase 3 viewport smoke.

## Success Criteria (Summary)

- Exactly 3 consecutive correct answers trigger reward eligibility once (unit tested).
- Timer expiry persists score ≥ 0 and duration ≥ 1s (unit + API tested).
- Unauthenticated complete leaves `practice_sessions` row count unchanged (integration tested).
- Guest signup CTA is `/auth/signup` with no persisted guest id (unit tested).
