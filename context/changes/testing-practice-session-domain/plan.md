# Practice Session Domain Test Rollout — Implementation Plan

## Overview

Add unit and API integration tests protecting test-plan risks **#2** (practice session logic usable on mobile — hook/timer/rocket logic only; viewport smoke deferred to Phase 3), **#4** (streak reward at exactly 3 consecutive correct; timer expiry persists score ≥ 0 and duration ≥ 1s), and **#5** (guest session leaves no DB row; signup prompt needs no persisted guest id). Builds on Phase 1 Vitest bootstrap and integration fixtures.

## Current State Analysis

- Phase 1 landed Vitest, `test:unit` (scoped to `src/lib`), `test:integration` (`tests` + `src/pages/api`), and `complete.test.ts` with 401/200/RLS coverage.
- Practice domain logic is split: pure helpers in `src/lib/practice/` (`constants.ts`, `rocket-phases.ts`, `shuffle.ts`), React hooks in `src/components/hooks/` (`usePracticeSession.ts`, `useSessionTimer.ts`), orchestration in `PracticeApp.tsx`.
- `npm run test:unit` does **not** include `src/components/hooks/` — hooks are outside the unit path.
- Guest completion bypasses API in `PracticeApp.tsx:53-61`; server enforces via 401 + RLS. Signup CTA is static `/auth/signup` (`SessionSummary.tsx:60-67`).
- No unit tests for streak, timer, rocket phases, or guest client branch.

## Desired End State

Developers can run `npm run test:run` locally and get:

1. **Unit tests** in `src/lib/practice/` covering streak scoring, duration clamping, reward threshold, rocket phase boundaries, and guest-vs-child persistence contracts — oracle from test-plan risk response guidance, not copied from implementation literals alone.
2. **Extended integration tests** in `complete.test.ts` asserting unauthenticated POST leaves `practice_sessions` row count unchanged, plus validation acceptance of `score: 0` and `duration_seconds: 1`.
3. **Cookbook entry** in `context/foundation/test-plan.md` §6.6 documenting practice-domain test patterns.
4. **Documented deferral** for mobile viewport smoke (Phase 3) and reward-during-wrong-answer UI edge case (current behavior, not a product fix).

### Key Discoveries:

- `STREAK_REWARD_THRESHOLD = 3` (`src/lib/practice/constants.ts:2`); reward gated in `PracticeApp.tsx:149-158` via `rewardPendingRef`.
- Wrong answer resets `consecutiveCorrect` immediately (`usePracticeSession.ts:85`); score never decrements.
- `finishSession` clamps duration to `[1, SESSION_DURATION_SECONDS]` (`PracticeApp.tsx:125-127, 51`).
- API schema already requires `score >= 0`, `duration_seconds >= 1` (`complete.ts:9-10`).
- Extracting pure functions to `src/lib/practice/` is the cheapest path — avoids adding `@testing-library/react` and fits existing `test:unit` scope.

## What We're NOT Doing

- Mobile viewport smoke / Playwright tests (test-plan Phase 3, risk #2 layout).
- CI test job changes (test-plan Phase 4).
- Fixing `StreakReward.tsx` hardcoded `"3 in a row!"` drift from constant.
- Fixing reward visibility when wrong answer submitted during celebration (document current behavior only).
- Re-testing risk #3 cross-user ownership (Phase 1 regression guard only).
- Adding MSW or mocking Supabase for integration tests.

## Implementation Approach

Three phases: (1) extract pure domain helpers from hook/orchestration code and unit-test them with independent oracles; (2) extend API integration tests for guest ephemerality and validation edges; (3) add guest client contract tests and update test-plan cookbook. Extraction keeps production hooks thin wrappers around tested pure functions — minimal behavior change, maximum test signal per cost × signal principle.

## Critical Implementation Details

**Oracle source:** Assertions must derive expected values from PRD/test-plan behavior (e.g., third consecutive correct triggers reward eligibility; duration floor is 1 second), not from re-reading the same function under test. Use `STREAK_REWARD_THRESHOLD` import only where testing constant wiring, not as the sole oracle for streak semantics.

**Integration row-count test:** Use admin client (`createAdminClient` from existing fixtures) to `select` count of `practice_sessions` before and after unauthenticated POST. Expect identical count and 401 response.

**Hook extraction boundary:** Extract `evaluateAnswer`, `clampSessionDuration`, and `shouldShowStreakReward` (or equivalent names matching existing conventions) — do not rewrite hook state management. Hooks call extracted functions; unit tests target `src/lib/practice/*.test.ts`.

## Phase 1: Pure Domain Unit Tests (Streak, Duration, Rocket)

### Overview

Extract testable pure functions for answer evaluation, streak transitions, duration clamping, and reward eligibility. Add colocated unit tests proving risk #4 core logic and risk #2 rocket progress helper.

### Changes Required:

#### 1. Scoring pure helpers

**File**: `src/lib/practice/scoring.ts` (new)

**Intent**: Move answer-evaluation and streak-transition logic out of `usePracticeSession` so unit tests can assert correct/wrong outcomes and streak reset without React.

**Contract**: Export functions that, given current streak/score and an answer value + problem operands, return the next `{ score, consecutiveCorrect, isCorrect }` state. Wrong answers reset `consecutiveCorrect` to 0 without decrementing score. Non-numeric or empty input counts as wrong.

#### 2. Duration clamp helper

**File**: `src/lib/practice/session-duration.ts` (new)

**Intent**: Centralize duration clamping used by `finishSession` and `persistSession` so timer-expiry persistence rules are unit-testable.

**Contract**: Export `clampSessionDuration(seconds: number, maxSeconds: number): number` returning `Math.max(1, Math.min(seconds, maxSeconds))`. Handle edge cases: 0 elapsed → 1; negative → 1; above max → max.

#### 3. Reward eligibility helper

**File**: `src/lib/practice/streak-reward.ts` (new)

**Intent**: Encode "exactly 3 consecutive correct triggers reward once" as a pure function testable independently of React refs.

**Contract**: Export logic that, given previous and new `consecutiveCorrect` and whether reward already shown this streak, returns whether reward should display. Firing at exactly `STREAK_REWARD_THRESHOLD`; not re-firing at 4+ until streak resets after reward complete.

#### 4. Wire hooks to extracted helpers

**File**: `src/components/hooks/usePracticeSession.ts`

**Intent**: Replace inline scoring logic in `submitAnswer` with calls to `scoring.ts` helpers — behavior unchanged.

**Contract**: `submitAnswer` delegates correctness/streak update to extracted function; hook retains feedback timer and queue advance.

**File**: `src/components/practice/PracticeApp.tsx`

**Intent**: Use `clampSessionDuration` in `finishSession` and `persistSession`; use streak-reward helper in reward `useEffect` (or inline equivalent call to pure function).

**Contract**: Duration values passed to guest in-memory session and child API POST both pass through clamp helper.

#### 5. Unit tests

**Files**: `src/lib/practice/scoring.test.ts`, `session-duration.test.ts`, `streak-reward.test.ts`, `rocket-phases.test.ts` (new)

**Intent**: Prove risk #4 behavior with independent oracles.

**Contract**:

| Test | Behavior asserted | Regression caught |
|------|-------------------|-------------------|
| Scoring — 3 correct in a row | `consecutiveCorrect` reaches 3; score is 3 | Streak counter not incrementing |
| Scoring — wrong after 2 correct | `consecutiveCorrect` resets to 0; score stays 2 | Streak not resetting on wrong |
| Scoring — non-numeric input | Treated as wrong; streak resets | Empty string accepted as correct |
| Duration — 0 elapsed | Clamped to 1 | Timer expiry saves 0 duration |
| Duration — 500 on 300 max | Clamped to 300 | Uncapped duration |
| Reward — at threshold 3 | Eligible once | Reward never fires |
| Reward — at 4 without reset | Not eligible again | Double reward per streak |
| Rocket phases — boundaries | `launch`/`fly`/`land` at LAUNCH_RATIO/LAND_RATIO edges | Wrong Lottie phase selection |

**Anti-pattern avoided:** No assertion on reward component CSS class; tests target count logic only.

### Success Criteria:

#### Automated Verification:

- `npm run test:unit` passes with new practice domain tests
- `npm run lint` passes
- `npm run test:run` passes (unit + integration; integration may skip if Supabase down)

#### Manual Verification:

- `usePracticeSession` behavior unchanged in dev — submit correct/wrong answers manually on `/practice`

---

## Phase 2: API Integration Extensions (Guest Ephemerality + Validation Edges)

### Overview

Extend `complete.test.ts` to prove risk #5 (no DB row on guest/unauthenticated complete) and risk #4 API contract (`score: 0`, `duration_seconds: 1` accepted).

### Changes Required:

#### 1. Guest row-count assertion

**File**: `src/pages/api/practice/complete.test.ts`

**Intent**: Prove unauthenticated session complete cannot create rows — defense beyond 401 status check.

**Contract**: New test: count `practice_sessions` via admin client before POST; POST without cookies; expect 401; count unchanged. Uses existing `setupIntegration` + admin client pattern from Phase 1 fixtures.

**Regression caught:** Accidental anon INSERT policy or API path that inserts before auth check.

**Anti-pattern avoided:** Testing guest flow only in browser without API assertion.

#### 2. Validation edge cases

**File**: `src/pages/api/practice/complete.test.ts`

**Intent**: Assert API accepts boundary values from risk #4 response guidance.

**Contract**: New authenticated tests:

| Body | Expected |
|------|----------|
| `score: 0`, `duration_seconds: 1` | 200; persisted values match |
| `score: 0`, `duration_seconds: 0` | 400 validation error |
| Invalid `practice_set_id` | 400 |

**Oracle:** Zod schema in `complete.ts:7-11` and test-plan "score ≥ 0 and duration ≥ 1s".

#### 3. Deferrals note

**File**: `context/changes/testing-practice-session-domain/deferrals.md` (new)

**Intent**: Document known gaps outside Phase 2 scope.

**Contract**: Entries for mobile viewport smoke (Phase 3), reward visibility during wrong-answer celebration, `StreakReward` hardcoded copy drift.

### Success Criteria:

#### Automated Verification:

- `npm run test:integration` passes with local Supabase (`npx supabase start`)
- New row-count and validation tests included
- `npm run lint` passes

#### Manual Verification:

- Confirm `describe.skipIf(!supabaseUp)` still skips cleanly when Supabase is stopped

---

## Phase 3: Guest Client Contracts + Cookbook

### Overview

Add lightweight unit tests for guest client-side contracts (no API call, signup href) and update test-plan cookbook §6.6.

### Changes Required:

#### 1. Guest persistence contract helper

**File**: `src/lib/practice/guest-session.ts` (new)

**Intent**: Encode guest-vs-child persistence decision as a pure function testable without React.

**Contract**: Export `shouldCallCompleteApi(mode: 'guest' | 'child'): boolean` returning `false` for guest, `true` for child. Export `buildEphemeralSession(score, durationSeconds, completedAt)` returning `LastSessionDTO` shape used by guest branch.

**File**: `src/components/practice/PracticeApp.tsx`

**Intent**: Guest branch uses extracted helper — behavior unchanged.

#### 2. Signup CTA contract

**File**: `src/lib/practice/guest-session.ts`

**Intent**: Centralize signup href so test can assert no guest id required.

**Contract**: Export `GUEST_SIGNUP_HREF = '/auth/signup'` (or getter with no query params). `SessionSummary.tsx` imports this constant.

#### 3. Unit tests

**File**: `src/lib/practice/guest-session.test.ts` (new)

**Intent**: Prove risk #5 client contracts.

**Contract**:

| Test | Behavior | Regression |
|------|----------|------------|
| `shouldCallCompleteApi('guest')` | false | Guest accidentally POSTs to API |
| `GUEST_SIGNUP_HREF` | `/auth/signup` with no search params | Signup requires persisted guest id |
| `buildEphemeralSession` | Returns score/duration/completed_at | Guest summary data loss |

#### 4. Test-plan cookbook

**File**: `context/foundation/test-plan.md`

**Intent**: Fill §6.6 with practice-domain patterns shipped in this phase.

**Contract**: Add subsection under §6.6 documenting: unit test location (`src/lib/practice/*.test.ts`), extraction pattern for hook logic, integration extension pattern for `complete.test.ts`, guest row-count assertion, deferral pointer to `deferrals.md`.

#### 5. Change status

**File**: `context/changes/testing-practice-session-domain/change.md`

**Intent**: Mark change ready for implementation review after all phases land.

**Contract**: `status: planned` during implementation; implementer advances to `implementing` / `implemented` per `/10x-implement`.

### Success Criteria:

#### Automated Verification:

- `npm run test:unit` passes including `guest-session.test.ts`
- `npm run test:run` passes
- `npm run lint` passes

#### Manual Verification:

- Guest flow on `/practice` still shows summary with "Sign up to save progress" linking to `/auth/signup`
- Child flow still persists via API

---

## Testing Strategy

### Unit Tests:

- All under `src/lib/practice/*.test.ts` — run via `npm run test:unit`
- Oracles from test-plan risk response guidance and PRD business rules
- Edge cases: non-numeric answer, duration 0, streak reset mid-run, reward at exactly 3

### Integration Tests:

- Extend existing `complete.test.ts` — run via `npm run test:integration`
- Requires local Supabase; reuse `setupIntegration`, `signInChild`, admin client
- Guest ephemerality: row count invariant, not just 401

### Manual Testing Steps:

1. Complete a guest session — confirm no new row in Supabase `practice_sessions` table
2. Complete a child session — confirm row inserted with correct score/duration
3. Trigger 3-in-a-row reward in browser — confirm animation plays once

## Performance Considerations

None — test-only change. `fileParallelism: false` in vitest config remains; integration tests stay sequential.

## Migration Notes

No schema or data migration. Pure function extraction is refactor-only; no API contract changes.

## References

- Research: `context/changes/testing-practice-session-domain/research.md`
- Test plan: `context/foundation/test-plan.md` §2 risks #2, #4, #5; §3 Phase 2
- Phase 1 plan: `context/changes/testing-bootstrap-auth-critical-path/plan.md`
- Guest design: `context/changes/guest-practice-session/plan-brief.md`
- Prior session spec: `context/archive/2026-06-28-addition-practice-session/plan.md`

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles.

### Phase 1: Pure Domain Unit Tests (Streak, Duration, Rocket)

#### Automated

- [x] 1.1 `npm run test:unit` passes with scoring, duration, streak-reward, and rocket-phases tests — d7a7a2c
- [x] 1.2 `npm run lint` passes — d7a7a2c
- [x] 1.3 `npm run test:run` passes — d7a7a2c

#### Manual

- [x] 1.4 Manual `/practice` answer submit behavior unchanged after hook extraction — d7a7a2c

### Phase 2: API Integration Extensions (Guest Ephemerality + Validation Edges)

#### Automated

- [x] 2.1 `npm run test:integration` passes with row-count and validation edge tests — d57ed64
- [x] 2.2 `npm run lint` passes — d57ed64

#### Manual

- [x] 2.3 Integration tests skip cleanly when Supabase is not running — d57ed64

### Phase 3: Guest Client Contracts + Cookbook

#### Automated

- [x] 3.1 `npm run test:unit` passes including guest-session tests — 4d6ff61
- [x] 3.2 `npm run test:run` passes — 4d6ff61
- [x] 3.3 `npm run lint` passes — 4d6ff61

#### Manual

- [x] 3.4 Guest summary CTA links to `/auth/signup` without query params; child persist still works — 4d6ff61
