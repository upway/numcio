# Practice Session Stop — Implementation Plan

## Overview

Add a fixed-bottom **Stop** button during the practice session so a child (or guest) can end a timed exercise early and see the same last-session summary — score and elapsed time — as when the rocket timer expires. Reuses the existing `finishSession` → `persistSession` → `SessionSummary` path in `PracticeApp.tsx`; no API or schema changes.

## Current State Analysis

S-02 (`addition-practice-session`) shipped a three-phase orchestrator (`picker` → `session` → `summary`) in `PracticeApp.tsx`. Timer expiry is the **only** session exit path today: `useSessionTimer` calls `finishSession`, which snapshots score and wall-clock elapsed seconds, persists (guest: in-memory / child: `POST /api/practice/complete`), and transitions to `SessionSummary`.

The duration formula is already elapsed-based — not hardcoded to 300s on completion:

```124:126:src/components/practice/PracticeApp.tsx
    const durationSeconds = sessionStartedAt
      ? clampSessionDuration(Math.floor((performance.now() - sessionStartedAt) / 1000), SESSION_DURATION_SECONDS)
      : SESSION_DURATION_SECONDS;
```

`expiryHandledRef` makes `finishSession` idempotent (prevents double-finish if Stop and timer fire together). S-02 removed a dev-only "End session" control when the timer shipped; S-05 adds the product-facing equivalent.

Roadmap slice S-05 marks this as **low risk** — main work is an always-visible, touch-friendly in-session control. Guest mode already skips the API via `shouldCallCompleteApi` in `guest-session.ts`.

### Key Discoveries:

- `finishSession` (`PracticeApp.tsx:118-138`) is the single completion handler — Stop should call it directly.
- `StreakReward` overlay is `pointer-events-none` with `z-10` (`StreakReward.tsx:92`) — a fixed footer Stop at higher z-index stays clickable during reward animation.
- `clampSessionDuration` is unit-tested (`session-duration.test.ts`) but elapsed-second **computation** lives inline in `finishSession` — not yet testable for early-stop scenarios.
- Picker flash during async `persistSession` exists for timer expiry too (`activePhase` falls back to `"picker"` when `sessionStartedAt` is cleared before `completedSession` is set) — **deferred** per planning decision.
- No `data-testid` convention in practice components; existing e2e uses role/label selectors (`AnswerInput` `aria-label="Your answer"`, `SessionSummary` "Session complete!").

## Desired End State

During an active practice session (child or guest), a **Stop** button is always visible in a fixed viewport footer. Tapping it immediately ends the session — no confirmation — and shows `SessionSummary` with the current score and elapsed time (less than 300s when stopped early). Child sessions persist via the existing complete API; guest sessions remain ephemeral. Stop works during streak reward animation and wrong-answer feedback.

### Verification:

1. Start session → answer a few problems → tap **Stop** → summary shows correct score and elapsed time under 5 min.
2. Repeat in guest mode (no DB row; signup CTA still visible).
3. Tap Stop during streak reward overlay → session still ends and summary appears.
4. Unit tests prove partial elapsed durations pass through clamp helper (e.g. 90s → 90, not 300).

## What We're NOT Doing

- Confirmation dialog or hold-to-stop gesture
- API, schema, or RLS changes
- New completion-reason field (`ended_early` vs `timer_expired`)
- E2E Playwright coverage for Stop path (manual verification only; e2e timer-expiry path unchanged)
- Fixing picker flash during async save (same deferral as timer expiry)
- Disabling or hiding Stop during streak reward
- Renaming `expiryHandledRef` (optional cleanup deferred)
- CI workflow changes

## Implementation Approach

Two phases: (1) extract elapsed-duration computation into the existing `session-duration.ts` pure helper and unit-test early-stop values; (2) add fixed-footer Stop UI wired to `finishSession` with touch-friendly sizing and session content padding so the footer does not obscure the Check button. No changes to `PracticeSession.tsx` props unless footer placement requires a layout wrapper adjustment in `PracticeApp.tsx`.

## Critical Implementation Details

**Session content padding:** A `fixed bottom-0` footer will overlap the Check button on narrow viewports unless the session column adds bottom padding (e.g. `pb-24` or equivalent) while `activePhase === "session"`. Match existing touch targets (`min-h-12` from `AnswerInput.tsx:45`).

**Z-index stacking:** Place the Stop footer above the streak reward overlay (`z-10`, `pointer-events-none`). Footer needs `z-20` (or similar) and remain interactive during reward animation per product decision.

## Phase 1: Early-Stop Duration Contract

### Overview

Extract elapsed-second computation from `finishSession` into a pure helper in `session-duration.ts` and add unit tests proving early stop persists partial duration — the core behavioral difference from timer expiry.

### Changes Required:

#### 1. Elapsed duration helper

**File**: `src/lib/practice/session-duration.ts`

**Intent**: Make the elapsed-time formula used at session finish unit-testable without React, so early-stop behavior is protected by `test:unit`.

**Contract**: Export `computeSessionDuration(startedAtMs: number, nowMs: number, maxSeconds: number): number` that returns `clampSessionDuration(Math.floor((nowMs - startedAtMs) / 1000), maxSeconds)`. When `startedAtMs` is absent or elapsed is 0, minimum is still 1 via existing clamp.

#### 2. Wire `finishSession` to helper

**File**: `src/components/practice/PracticeApp.tsx`

**Intent**: Replace inline duration math in `finishSession` with `computeSessionDuration(sessionStartedAt, performance.now(), SESSION_DURATION_SECONDS)`, preserving the fallback when `sessionStartedAt` is null.

**Contract**: Duration passed to `persistSession` for both guest and child modes uses the extracted helper. Timer expiry and manual Stop share the same code path.

#### 3. Unit tests for early stop

**File**: `src/lib/practice/session-duration.test.ts`

**Intent**: Assert partial elapsed times survive to persistence values — the regression signal for S-05.

**Contract**: Add cases with fixed `startedAtMs` / `nowMs` pairs:

| Elapsed (simulated) | Expected output |
|---|---|
| 90s | 90 |
| 1s | 1 |
| 0ms (same tick) | 1 (floor + clamp minimum) |
| 301s | 300 (clamp max) |

Oracle: independent wall-clock math, not re-reading implementation literals alone.

### Success Criteria:

#### Automated Verification:

- Unit tests pass: `npm run test:unit`
- Full test run passes: `npm run test:run`
- Linting passes: `npm run lint`

#### Manual Verification:

- Timer expiry still shows ~5 min on summary after Phase 1 wiring (no behavioral regression)

**Implementation Note**: After completing this phase and all automated verification passes, pause here for manual confirmation from the human that the manual testing was successful before proceeding to the next phase.

---

## Phase 2: Stop Button UI

### Overview

Add a fixed viewport footer with a touch-friendly **Stop** button visible throughout the session phase. Tapping it calls `finishSession()` immediately. Same UX for child and guest modes.

### Changes Required:

#### 1. Fixed footer Stop control

**File**: `src/components/practice/PracticeApp.tsx`

**Intent**: Give the child a always-visible escape hatch from the timed session without waiting for the rocket timer.

**Contract**:

- Render only when `activePhase === "session"`.
- Fixed to viewport bottom (`fixed bottom-0 inset-x-0` or equivalent), centered within readable width, `z-20` or higher.
- `Button` with label **Stop**, `size="lg"`, `min-h-12`, `aria-label="Stop session"`.
- `onClick` calls `void finishSession()` (idempotency via `expiryHandledRef`).
- No disabled state during streak reward or wrong-answer feedback.
- Add bottom padding to the session content column so Check button and answer input are not hidden behind the footer.

**Optional variant**: `variant="outline"` to visually distinguish from primary **Check** / **Start** actions — follow existing shadcn button patterns in the session UI.

#### 2. Guest and child parity

**File**: `src/components/practice/PracticeApp.tsx`

**Intent**: Roadmap requires both modes support Stop with the same summary transition.

**Contract**: Stop footer renders regardless of `mode` prop. `persistSession` branching unchanged — guest ephemeral summary, child API POST.

### Success Criteria:

#### Automated Verification:

- Linting passes: `npm run lint`
- Unit tests still pass: `npm run test:unit`

#### Manual Verification:

- **Child mode:** Log in → Start → answer 2–3 problems → tap **Stop** → summary shows correct score and elapsed time under 5 min → **Play again** restarts session
- **Guest mode:** Open `/practice` unauthenticated → Start → Stop early → summary shows score/time, signup CTA visible, no console errors
- **During streak reward:** Reach 3-in-a-row → tap **Stop** while animation plays → summary appears with score including rewarded answers
- **During wrong feedback:** Submit wrong answer → tap **Stop** during "Not quite" message → summary appears
- **Mobile viewport (390px width):** Stop footer is tappable without obscuring answer input; no horizontal overflow
- **Timer parity:** Letting timer expire still works; summary shows ~5 min duration

**Implementation Note**: After completing this phase and all automated verification passes, pause here for manual confirmation from the human that the manual testing was successful before proceeding to the next phase.

---

## Testing Strategy

### Unit Tests:

- `computeSessionDuration` partial elapsed values (90s, 1s, 0ms → 1, above max → 300)
- Existing `clampSessionDuration` cases remain green

### Integration Tests:

- No new API tests — Stop uses the same `POST /api/practice/complete` contract as timer expiry

### Manual Testing Steps:

1. Child: login → practice → Start → answer problems → Stop → verify score + partial time on summary
2. Guest: unauthenticated practice → Start → Stop → verify ephemeral summary + signup link
3. Stop during streak reward animation
4. Stop during wrong-answer feedback
5. Mobile viewport footer reachability (iPhone 13 or DevTools 390×844)
6. Timer expiry regression (~5 min summary)

## Performance Considerations

Negligible — one additional button in the session phase DOM. No new network calls or timers.

## Migration Notes

Not applicable. No schema or data migration.

## References

- Roadmap S-05: `context/foundation/roadmap.md`
- Prior session completion: `context/archive/2026-06-28-addition-practice-session/plan.md`
- Domain test patterns: `context/changes/testing-practice-session-domain/plan.md`
- Orchestrator: `src/components/practice/PracticeApp.tsx:118-138`
- Duration clamp: `src/lib/practice/session-duration.ts`

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands.

### Phase 1: Early-Stop Duration Contract

#### Automated

- [x] 1.1 Unit tests pass: `npm run test:unit` — abfb965
- [x] 1.2 Full test run passes: `npm run test:run` — abfb965
- [x] 1.3 Linting passes: `npm run lint` — abfb965

#### Manual

- [x] 1.4 Timer expiry still shows ~5 min on summary after Phase 1 wiring (no behavioral regression) — abfb965

### Phase 2: Stop Button UI

#### Automated

- [x] 2.1 Linting passes: `npm run lint` — abfb965
- [x] 2.2 Unit tests still pass: `npm run test:unit` — abfb965

#### Manual

- [x] 2.3 Child mode: Stop early → summary shows correct score and partial elapsed time → Play again works — abfb965
- [x] 2.4 Guest mode: Stop early → ephemeral summary + signup CTA, no errors — abfb965
- [x] 2.5 Stop works during streak reward animation — abfb965
- [x] 2.6 Stop works during wrong-answer feedback — abfb965
- [x] 2.7 Mobile viewport (390px): Stop tappable, answer input not obscured — abfb965
- [x] 2.8 Timer expiry regression: natural end still shows ~5 min duration — abfb965
