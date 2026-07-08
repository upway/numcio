# Guest Practice Session — Plan Brief

> Full plan: `context/changes/guest-practice-session/plan.md`

## What & Why
This plan delivers roadmap slice `S-03 (guest-practice-session)`: a child can start and finish the full addition timed practice session as an anonymous guest (no signup/login). It reuses the existing timed session loop and rewards UI, but keeps results ephemeral and offers account creation afterward to save progress.

## Starting Point
Authenticated practice already exists:
- `/practice` is protected and only loads the practice catalog when `user` is present.
- `PracticeApp` persists sessions by calling `POST /api/practice/complete`.
- `SessionSummary` has no guest signup CTA.
Also, the Supabase schema allows anon reads for some tables (e.g. avatars) but `practice_sets` / `practice_problems` are currently authenticated-only.

## Desired End State
Signed-out users can click “Practice as guest”, complete the timed loop (rocket timer + 3-in-a-row reward + summary), and then see a signup offer (“Sign up to save progress”). Guest sessions do not insert rows into `practice_sessions`, while authenticated sessions preserve the existing persistence + retry UI behavior.

## Key Decisions Made
| Decision | Choice | Why (1 sentence) |
|---|---|---|
| Guest entry routing | Reuse a single `/practice` route and infer mode from auth presence | Minimizes routing duplication and keeps the slice small. |
| Guest catalog access | Add `anon` SELECT RLS policies for `practice_sets` and `practice_problems` | Keeps the data model simple and aligns with existing anon-readable catalog patterns. |
| Guest session completion | Bypass `/api/practice/complete` and keep results in-memory only | Avoids `401` and guarantees ephemerality per PRD. |
| Post-session UX | Show signup CTA in guest `SessionSummary`; hide persistence retry UI | Implements FR-010 while preventing confusing error states for guests. |
| Error handling approach | Keep existing saveFailed + retry UI for logged-in sessions | Preserves the proven behavior and reduces regression risk. |
| Verification approach | Manual end-to-end checks + `npm run lint` / `npm run build` | Matches repo tooling and avoids over-investing in new test infrastructure. |
| Guest performance strategy | SSR-load the catalog in `practice.astro` | Avoids extra client fetches and loading states. |

## Scope
**In scope:**
- Middleware/routing changes so guests can reach `/practice`.
- RLS migration updates for anon catalog reads.
- Guest mode branching in `PracticeApp` and guest signup CTA in `SessionSummary`.
- Graceful “catalog unavailable” behavior for guests.

**Out of scope:**
- Persisting guest results without login.
- New DB tables/schemas beyond adding RLS policies.
- Automated unit/e2e test runner setup.

## Architecture / Approach
1. Make `/practice` accessible to anonymous visitors.
2. Add Supabase `anon` SELECT policies for the practice catalog tables.
3. Thread a `mode` prop (`guest` vs `child`) from `practice.astro` into the `PracticeApp` React island.
4. In guest mode, skip persistence and show the signup CTA after the summary.

## Phases at a Glance
| Phase | What it delivers | Key risk |
|---|---|---|
| 1. Guest access + catalog loading | `/practice` works for guests and loads the set picker | RLS misconfiguration breaks anon reads |
| 2. Guest completion + signup CTA | Guest sessions complete ephemerally and offer signup | Accidentally calling `/api/practice/complete` for guests |
| 3. Failure-mode polish + verification | Clear unavailable state + final cross-mode sanity | Edge-case regressions around timer expiry or summary |

**Prerequisites:**
- Supabase schema exists (F-01) and `practice_sets` / `practice_problems` seed exists.
- Auth + existing practice session loop (S-02) works for logged-in children.

**Estimated effort:** ~2-3 sessions across 3 phases.

## Open Risks & Assumptions
- Adding anon SELECT RLS policies is acceptable for MVP (practice catalog is non-sensitive).
- Guest session does not require any additional DB writes or progress restoration beyond the signup CTA.

## Success Criteria (Summary)
- Guests can complete the timed addition loop and reach the summary screen without login.
- Guest results remain ephemeral (no `practice_sessions` insertion).
- After summary, guests are offered account creation to save progress, while authenticated behavior remains unchanged.

