---
date: 2026-07-12T19:15:00+02:00
researcher: Cursor Agent
git_commit: 4fbefed85698d12e2b1ca1b9ec67460fb1c59c5f
branch: main
repository: 10xdevs
topic: "Phase 2 test rollout — practice session domain (risks #2, #4, #5)"
tags: [research, codebase, practice, streak, timer, guest, vitest, testing]
status: complete
last_updated: 2026-07-12
last_updated_by: Cursor Agent
---

# Research: Practice session domain test rollout (Phase 2)

**Date**: 2026-07-12T19:15:00+02:00
**Researcher**: Cursor Agent
**Git Commit**: 4fbefed85698d12e2b1ca1b9ec67460fb1c59c5f
**Branch**: main
**Repository**: 10xdevs

## Research Question

Ground rollout Phase 2 of `context/foundation/test-plan.md` for risks #2 (mobile practice flow), #4 (streak reward + timer expiry scoring), and #5 (guest ephemerality + signup prompt). Verify risk response guidance against the live codebase; locate anchors; identify cheapest test layers; flag speculative risks or misleading hot-spot evidence.

## Summary

Practice session logic is **hook-based** (not a formal state-machine library): `usePracticeSession` owns scoring/streak/answer flow, `useSessionTimer` owns expiry, and `PracticeApp` orchestrates phases (`picker` → `session` → `summary`), persistence, and reward display.

**Risk #2 (mobile practice):** Answer input uses `inputMode="numeric"`, large typography, and `min-h-12` touch targets on Check/CTA buttons. Rocket progress is a pure `getRocketPhase` helper plus Lottie animation. **No practice-specific breakpoint tests exist**; mobile viewport smoke is correctly deferred to Phase 3. Phase 2 should unit-test hook logic and `rocket-phases.ts`; layout risks (fixed `p-8` padding, rocket `overflow-visible` on narrow portrait) are noted for Phase 3.

**Risk #4 (streak + timer scoring):** `STREAK_REWARD_THRESHOLD = 3` in `src/lib/practice/constants.ts`. Reward fires once when `consecutiveCorrect === 3` (`PracticeApp.tsx:149-158`). Wrong answers reset streak immediately (`usePracticeSession.ts:85`). Timer expiry calls `finishSession`, clamps duration to `[1, 300]`, and persists score ≥ 0. **No unit tests** cover hooks or streak/timer paths. One edge case: wrong answer during visible reward does not hide `showReward` (reward animation can overlap input).

**Risk #5 (guest ephemeral):** Guest completion is **client-side only** — `persistSession` bypasses API when `mode === "guest"` (`PracticeApp.tsx:53-61`). Server enforces via 401 on `/api/practice/complete` plus RLS (authenticated-only INSERT). Signup CTA is a plain `/auth/signup` link with no guest id (`SessionSummary.tsx:60-67`). Phase 1 already tests 401 unauthenticated POST; Phase 2 should add row-count assertion and guest-branch unit coverage.

**Hot-spot verification:** `src/components/practice` is the correct likelihood evidence. Failure paths also live in `src/components/hooks/`, `src/lib/practice/`, and `src/pages/api/practice/complete.ts` — expected per principle #3.

**Test infrastructure gap:** `npm run test:unit` scopes to `src/lib` only; practice hooks live under `src/components/hooks/` and are **outside** the unit path. Planning must widen unit scope or extract pure helpers into `src/lib/practice/`.

## Risk Response Guidance Verification

| Risk | Test-plan guidance | Verified? | Correction / note |
|------|-------------------|-----------|-------------------|
| #2 | Child submits answers, sees rocket progress, reaches summary on mobile | **Partially** — logic exists; mobile layout unproven until Phase 3 | Cheapest layer confirmed: unit on hooks + `rocket-phases.ts`; one mobile smoke deferred to Phase 3. Anti-pattern confirmed: no Playwright matrix needed in Phase 2. |
| #2 | Challenge: CSS looks fine on devtools resize | Valid | Practice card uses fixed `p-8` at all widths (`practice.astro:57`); rocket uses `overflow-visible` — real narrow-viewport risks remain. |
| #4 | Exactly 3 consecutive correct → reward once | **Yes** | `STREAK_REWARD_THRESHOLD = 3`; reward gated by `rewardPendingRef` (`PracticeApp.tsx:149-167`). |
| #4 | Timer expiry persists score ≥ 0 and duration ≥ 1s | **Yes** | `finishSession` clamps duration (`PracticeApp.tsx:125-127, 51`); API schema `min(1)` (`complete.ts:10`). Score is passthrough from `session.score` (never negative). |
| #4 | Challenge: streak counter UI matches logic | Valid | UI displays `session.consecutiveCorrect` (`PracticeSession.tsx:39-45`); hardcoded `"3 in a row!"` in `StreakReward.tsx:46` not tied to constant — minor drift risk. |
| #5 | Guest session leaves no DB row | **Yes** — client bypass + server 401 + RLS | Phase 1 tests 401; row-count assertion still missing. |
| #5 | Signup prompt does not require prior persisted guest id | **Yes** | Static `href="/auth/signup"` only; no query params or storage handoff. |

## Detailed Findings

### Session orchestration (`PracticeApp.tsx`)

- Phase type: `"picker" | "session" | "summary"` (`PracticeApp.tsx:17`)
- Session start resets refs and calls `session.startSession()` (`PracticeApp.tsx:169-185`)
- Timer wired with `useSessionTimer(SESSION_DURATION_SECONDS, ...)`; expiry invokes `finishSession` (`PracticeApp.tsx:145-147`)
- `finishSession` is idempotent via `expiryHandledRef` (`PracticeApp.tsx:119-139`)
- Reward effect: fires at exactly `STREAK_REWARD_THRESHOLD`, once per streak (`PracticeApp.tsx:149-158`)
- `persistSession`: guest → in-memory `completedSession`; child → `POST /api/practice/complete` (`PracticeApp.tsx:49-100`)

### Scoring and streak (`usePracticeSession.ts`)

- Constants: `WRONG_FEEDBACK_MS = 800` (line 5)
- Correct answer: `score++`, `consecutiveCorrect++`, advance queue (`usePracticeSession.ts:78-82`)
- Wrong answer: `consecutiveCorrect = 0`, 800ms feedback overlay (`usePracticeSession.ts:85-91`)
- Guards: inactive session, active feedback, empty queue (`usePracticeSession.ts:68`)
- `resetStreak()` called after reward animation completes (`PracticeApp.tsx:163-167`)

### Timer (`useSessionTimer.ts`)

- 100ms interval; `onExpire` fires once when elapsed ≥ `durationSeconds` (`useSessionTimer.ts:3-48`)
- Input disabled when `!session.isActive || timer.isExpired` (`PracticeApp.tsx:229`)

### Rocket progress (`rocket-phases.ts`, `RocketTimer.tsx`)

- Pure phase helper: `launch` / `fly` / `land` from `LAUNCH_RATIO` 0.05, `LAND_RATIO` 0.1 (`rocket-phases.ts:9-26`)
- `RocketTimer` maps elapsed → progress bar + Lottie asset per phase (`RocketTimer.tsx:62-65`)
- Reduced-motion fallbacks exist (`RocketTimer.tsx:24-56`, `StreakReward.tsx:18-50`)

### Answer input (`AnswerInput.tsx`, `PracticeSession.tsx`)

- `inputMode="numeric"`, `pattern="[0-9]*"` (`AnswerInput.tsx:25-26`)
- Enter key submits (`AnswerInput.tsx:14-18`)
- Check button `min-h-12 min-w-32` (`AnswerInput.tsx:45`)
- Disabled during wrong-feedback overlay (`PracticeSession.tsx:53`)

### Complete-session API (`complete.ts`)

- Single endpoint: `POST /api/practice/complete`
- Schema: `practice_set_id` (uuid), `score` int ≥ 0, `duration_seconds` int 1–3600 (`complete.ts:7-11`)
- Auth required → 401 (`complete.ts:35-40`)
- Insert binds `child_id: user.id` from session, not body (`complete.ts:56-65`)
- RLS: `practice_sessions_insert_own` with `child_id = auth.uid()` (`20260627120000_child_domain_schema.sql:151-156`)

### Guest flow

- `/practice` is public; mode = `user ? "child" : "guest"` (`practice.astro:50`)
- No URL guest flag — auth presence only (matches test-plan challenge)
- Anon SELECT on `practice_sets` / `practice_problems` only (`20260708120000_guest_practice_anon_select.sql`)
- `SessionSummary` guest CTA: `/auth/signup`, no params (`SessionSummary.tsx:60-67`)
- Signup API redirects to `/practice` on success; no guest handoff (`signup.ts:108`)

### Existing tests

| File | Coverage | Phase 2 gap |
|------|----------|-------------|
| `src/pages/api/practice/complete.test.ts` | 401 unauth, 200 auth insert, RLS cross-user block | No row-count for guest 401; no validation edge cases (`score: 0`, `duration: 1`) |
| `tests/integration-smoke.test.ts` | Auth fixture seeding | No practice flow |
| `src/lib/validators/child-auth.test.ts`, `child-auth.test.ts` | Auth validators | Unrelated |
| Auth API tests | Phase 1 risks #1, #7 | Unrelated |

**No tests for:** `usePracticeSession`, `useSessionTimer`, `rocket-phases.ts`, `PracticeApp` guest branch, `SessionSummary` CTA.

### Test infrastructure (Phase 1 landed)

- Vitest configured; scripts: `test:unit` → `src/lib` only, `test:integration` → `tests src/pages/api`
- Fixtures: `tests/fixtures/constants.ts`, `seed-children.ts`
- Helpers: `tests/setup/integration.ts`, `tests/helpers/container.ts`, `ssr-client-from-cookies.ts`
- Deferrals: watch-mode flakes, rate-limit gaps (`testing-bootstrap-auth-critical-path/deferrals.md`)

## Code References

- `src/components/practice/PracticeApp.tsx:17-41` — phase state and refs
- `src/components/practice/PracticeApp.tsx:49-100` — `persistSession` guest vs child
- `src/components/practice/PracticeApp.tsx:119-139` — `finishSession` expiry path
- `src/components/practice/PracticeApp.tsx:149-167` — streak reward trigger and reset
- `src/components/hooks/usePracticeSession.ts:66-94` — `submitAnswer` scoring logic
- `src/components/hooks/useSessionTimer.ts:3-48` — timer expiry callback
- `src/lib/practice/constants.ts:1-3` — `SESSION_DURATION_SECONDS`, `STREAK_REWARD_THRESHOLD`
- `src/lib/practice/rocket-phases.ts:9-26` — `getRocketPhase` pure helper
- `src/components/practice/AnswerInput.tsx:14-47` — mobile-friendly input
- `src/components/practice/SessionSummary.tsx:60-67` — guest signup CTA
- `src/pages/api/practice/complete.ts:7-71` — complete-session API
- `src/pages/practice.astro:50,57-65` — mode inference and layout shell
- `supabase/migrations/20260708120000_guest_practice_anon_select.sql` — anon catalog read only

## Architecture Insights

1. **Three-layer split:** pure helpers (`src/lib/practice/`), React hooks (`src/components/hooks/`), orchestration (`PracticeApp.tsx`). Unit tests should target pure helpers first; hook tests need `@testing-library/react` or extraction.
2. **Guest ephemerality is defense-in-depth:** client branch + API 401 + RLS — a single layer failure still blocks DB rows.
3. **Reward is UI-side only:** streak logic in hook; reward visibility in `PracticeApp` effect — tests must cover both layers for risk #4.
4. **Duration safety is duplicated:** client clamps in `persistSession`/`finishSession`; API validates `min(1)` — both should be asserted.

## Historical Context

- `context/changes/guest-practice-session/plan-brief.md` — guest bypass API, anon RLS, signup CTA without persisted id
- `context/changes/guest-practice-session/reviews/impl-review-phase-2.md` — confirms guest bypasses `/api/practice/complete`
- `context/changes/testing-bootstrap-auth-critical-path/research.md` — risk #3 anchors; guest ephemerality deferred to Phase 2
- `context/archive/2026-06-28-addition-practice-session/plan.md` — original session/scoring spec intent

## Recommended Test Layers (cost × signal)

| Priority | Target | Layer | Risks |
|----------|--------|-------|-------|
| 1 | `getRocketPhase` + duration clamp pure logic | unit (`src/lib/practice/*.test.ts`) | #2, #4 |
| 2 | `usePracticeSession` submit/streak/reset (or extracted pure functions) | unit (widen vitest scope or extract) | #4 |
| 3 | `useSessionTimer` expiry callback | unit | #4 |
| 4 | `complete.test.ts` — row count unchanged on 401; `score: 0`, `duration_seconds: 1` | API integration | #4, #5 |
| 5 | Guest `persistSession` no-fetch + signup CTA href | unit/component | #5 |
| 6 | Mobile viewport smoke on `/practice` | e2e (Phase 3) | #2 |

## Open Questions

1. **Unit test location:** Extract scoring helpers to `src/lib/practice/` (fits `test:unit` scope) vs add `src/components/hooks/**/*.test.ts` to vitest config?
2. **Hook testing:** Add `@testing-library/react` for `renderHook` or test via extracted pure functions only?
3. **Reward edge case:** Should wrong answer during celebration hide `showReward`? (product decision; test should document current behavior.)

## Speculative / Misleading Flags

- **Not speculative:** All three risks describe implemented behavior.
- **Hot-spot partial:** `src/components/practice` is correct primary evidence; hooks and `src/lib/practice/` are co-equal anchors for #4.
- **Minor drift:** `StreakReward.tsx` hardcodes "3 in a row!" instead of importing `STREAK_REWARD_THRESHOLD`.
