# Shorter Practice Session Implementation Plan

## Overview

Shorten the timed practice session from 5 minutes (`SESSION_DURATION_SECONDS = 300`) to **2 minutes (`120`)** via the shared practice constant so the rocket timer, elapsed clamp, and last-session summary all use the new window for both child and guest. Product experiment only — PRD 5–10 minute guidance stays unchanged.

## Current State Analysis

S-02 shipped a single duration knob in `src/lib/practice/constants.ts`. `PracticeApp` wires that constant into `useSessionTimer`, `RocketTimer`, `computeSessionDuration` / `clampSessionDuration`, and (for children) `POST /api/practice/complete`. Guest mode reuses the same path and only branches on persistence.

Rocket launch/fly/land phases are **ratio-based** (`LAUNCH_RATIO` / `LAND_RATIO` in `rocket-phases.ts`), so visual progress scales automatically when the constant changes. Absolute “15s / 30s of 300s” wording in comments is stale once duration is 120.

E2E mobile smoke already imports `SESSION_DURATION_SECONDS` for Playwright clock fast-forward (`tests/e2e/helpers/clock.ts`, `practice-mobile.spec.ts`) — no hardcoded expiry wait. Unit helpers in `session-duration.test.ts` / `rocket-phases.test.ts` take a parametric max/duration and may still use `300` as an arbitrary fixture; that does not encode product session length.

Working tree may already contain an uncommitted `300 → 120` edit in `constants.ts`; treat `120` as the desired end state either way.

Roadmap S-08 open unknowns resolved in planning: default **120s**; PRD left as-is (MVP experiment); streak threshold unchanged.

### Key Discoveries:

- Single import site for product duration: `PracticeApp.tsx` (timer, rocket, clamp/compute) — no per-mode override.
- API Zod cap remains `duration_seconds.max(3600)` — sanity bound, not session length; client clamps to the constant before POST.
- E2E comment at `practice-mobile.spec.ts` still says “without waiting real 300s” while the helper already tracks the constant.
- `rocket-phases.ts:3-6` comments still cite absolute seconds for a 300s session.

## Desired End State

Starting a practice session (child or guest) runs a **120-second** rocket timer. On expiry (or Stop, if S-05 is present), summary `duration_seconds` is clamped to `[1, 120]`. Streak reward threshold stays at 3. Live comments/E2E notes no longer imply a 5-minute session. PRD / archived plans still describe 5–10 min / 300s as historical or aspirational context.

### Verification:

1. Start session → rocket reaches end state at ~2 minutes (or via E2E clock fast-forward using the constant).
2. Summary shows elapsed ≤ 120s after natural expiry.
3. Guest and child both use the shorter window.
4. Unit suite still passes; mobile practice E2E still reaches summary without a real wall-clock wait.

## What We're NOT Doing

- Revising PRD 5–10 minute guidance or success metrics (MVP experiment only)
- Changing `STREAK_REWARD_THRESHOLD` or streak/reward UX
- API, schema, RLS, or Zod max changes
- Per-level / per-set duration overrides (deferred to S-07 unknown)
- Rewriting archival plans or unrelated context docs that mention 300s / 5 minutes
- Rewriting parametric unit fixtures that use `300` only as an arbitrary `maxSeconds` / example duration
- Adding a unit pin that `SESSION_DURATION_SECONDS === 120`
- New E2E specs beyond the existing constant-driven path

## Implementation Approach

Two small phases: (1) set the shared constant to 120; (2) refresh runtime comments and the one live E2E note that still hardcode “300s” as the session length. Verification is existing `test:unit` plus the practice mobile E2E path that already imports the constant.

## Phase 1: Retune Session Duration

### Overview

Make `SESSION_DURATION_SECONDS` equal **120** so timer, rocket, clamp, and summary all share the shorter window.

### Changes Required:

#### 1. Shared duration constant

**File**: `src/lib/practice/constants.ts`

**Intent**: Encode the S-08 product decision (2-minute sessions) in the single constant consumed by `PracticeApp` for child and guest.

**Contract**: `export const SESSION_DURATION_SECONDS = 120` (replace `300`). Leave `STREAK_REWARD_THRESHOLD` and `PRACTICE_SET_SLUG` unchanged. If the working tree already has `120`, keep it — no further code edits in this phase.

### Success Criteria:

#### Automated Verification:

- `SESSION_DURATION_SECONDS` exports `120` in `src/lib/practice/constants.ts`
- Unit tests pass: `npm run test:unit`
- Lint passes: `npm run lint`

#### Manual Verification:

- Dev session (child or guest): visual rocket completes in ~2 minutes, or confirm via shortened manual wait that expiry lands on summary with duration ≤ 120s

**Implementation Note**: After completing this phase and all automated verification passes, pause here for manual confirmation from the human that the manual testing was successful before proceeding to the next phase. Phase blocks use plain bullets — the corresponding `- [ ]` checkboxes for these items live in the `## Progress` section at the bottom of the plan.

---

## Phase 2: Align Runtime Comments & E2E Wording

### Overview

Remove misleading “of 300s” / “real 300s” wording from live runtime comments so agents and humans reading the code see a 120s session.

### Changes Required:

#### 1. Rocket phase comment examples

**File**: `src/lib/practice/rocket-phases.ts`

**Intent**: Keep ratio constants as-is; update JSDoc examples so absolute seconds match a 120s session (or drop absolute seconds and describe ratios only).

**Contract**: Comments for `LAUNCH_RATIO` / `LAND_RATIO` must not claim “15s of 300s” / “30s of 300s”. Prefer ratio-only wording, or examples for 120s (e.g. ~6s launch / ~12s land). Do not change `LAUNCH_RATIO`, `LAND_RATIO`, or `getRocketPhase` behavior.

#### 2. Mobile E2E expiry comment

**File**: `tests/e2e/practice-mobile.spec.ts`

**Intent**: Stop implying the product session is still 300s in the smoke spec narrative.

**Contract**: Replace the “without waiting real 300s” comment with wording tied to session duration / the imported constant (e.g. “without waiting the full session duration”). Keep `advancePracticeSessionToExpiry(page, SESSION_DURATION_SECONDS)` as-is.

### Success Criteria:

#### Automated Verification:

- Unit tests pass: `npm run test:unit`
- Lint passes: `npm run lint`
- Practice mobile E2E still green (uses constant for clock): `npm run test:e2e` targeting the practice mobile smoke, or the project’s usual practice-mobile Playwright entry — same path as `tests/e2e/practice-mobile.spec.ts`

#### Manual Verification:

- Grep of `src/` and `tests/e2e/` for session-length “300s” / “5-minute” claims shows no remaining live references that describe the **current** product duration (parametric unit fixtures using `maxSeconds = 300` are allowed)

**Implementation Note**: After completing this phase and all automated verification passes, pause here for manual confirmation from the human that the manual testing was successful before proceeding.

---

## Testing Strategy

### Unit Tests:

- Existing `session-duration` and `rocket-phases` suites — no required fixture rewrite; they stay parametric
- No new assertion pinning the constant to 120

### Integration Tests:

- No API contract change; existing `complete` tests unchanged

### Manual Testing Steps:

1. Start a child session on `/practice`, confirm rocket / expiry feel like ~2 minutes (or spot-check remaining time via early Stop if available — elapsed should be &lt; 120)
2. Repeat as guest — same timer length; no DB persist
3. After natural expiry, summary duration ≤ 120s
4. Optional: confirm a typical answering pace can still earn a 3-in-a-row reward within 120s (accept if not — product risk acknowledged, no code change)

## Performance Considerations

Negligible — shorter sessions reduce wall-clock work per play; no extra renders or network calls.

## Migration Notes

No DB migration. Existing `practice_sessions.duration_seconds` rows may still be up to 300 from prior sessions; that is historical data and remains valid under the API’s `max(3600)` sanity cap.

## References

- Roadmap: `context/foundation/roadmap.md` (S-08)
- Prior duration contract: `context/archive/2026-06-28-addition-practice-session/plan.md`
- Shared constant consumers: `src/components/practice/PracticeApp.tsx`
- E2E clock helper: `tests/e2e/helpers/clock.ts`

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Retune Session Duration

#### Automated

- [x] 1.1 `SESSION_DURATION_SECONDS` exports `120` in `src/lib/practice/constants.ts` — c8061d2
- [x] 1.2 Unit tests pass: `npm run test:unit` — c8061d2
- [x] 1.3 Lint passes: `npm run lint` — c8061d2

#### Manual

- [x] 1.4 Dev session (child or guest): rocket completes in ~2 minutes, or expiry summary shows duration ≤ 120s — c8061d2

### Phase 2: Align Runtime Comments & E2E Wording

#### Automated

- [x] 2.1 Unit tests pass: `npm run test:unit` — 855b4e0
- [x] 2.2 Lint passes: `npm run lint` — 855b4e0
- [x] 2.3 Practice mobile E2E still green (`tests/e2e/practice-mobile.spec.ts` path) — 855b4e0

#### Manual

- [x] 2.4 Grep of `src/` and `tests/e2e/` shows no live claims that current session length is 300s / 5 minutes (parametric `maxSeconds = 300` fixtures allowed) — 855b4e0
