# Addition Practice Session Implementation Plan

## Overview

Deliver roadmap slice S-02 (north star): a logged-in child selects the seeded `addition-up-to-10` practice set on `/practice`, completes a 5-minute timed exercise with a rocket-style visual timer, earns a reward animation after 3 consecutive correct answers, and sees a session summary (score + duration) with a Play again action. Builds on F-01 schema (no new migrations) and S-01 auth (protected `/practice` stub). Satisfies US-01 and FR-004 through FR-008.

## Current State Analysis

- **Data layer ready:** `practice_sets`, `practice_problems` (25 rows), and `practice_sessions` exist with RLS (`supabase/migrations/20260627120000_child_domain_schema.sql` lines 92–156). Seed slug `addition-up-to-10` at `supabase/seed.sql` lines 43–51.
- **Auth ready:** Child picture-password signup/login archived (S-01). Middleware protects `/practice` via `startsWith` (`src/middleware.ts` lines 4–22). Post-auth redirects land on `/practice`.
- **Entry stub only:** `src/pages/practice.astro` loads `child_profiles` + avatar greeting; placeholder copy "coming soon". No practice data queries, no React practice components, no `/api/practice/*` routes.
- **Types defined, unused:** `PracticeSet`, `PracticeProblem`, `PracticeSession` in `src/types.ts` lines 9–13 — not imported elsewhere in `src/`.
- **UI conventions:** Interactive flows use React islands with `client:load` (e.g. `src/pages/auth/signin.astro` line 31). Server mutations use Astro API routes with cookie SSR `createClient` (`src/pages/api/auth/signin.ts`). No browser Supabase client exists.
- **Assets:** `public/catalog/avatars/rocket.svg` available for rocket timer visual. `tw-animate-css` in `src/styles/global.css` for reward animations.

## Desired End State

After this plan completes:

1. Child at `/practice` sees greeting + practice set picker (MVP: single `addition-up-to-10` card).
2. Starting a set launches a 5-minute session: problems in random order without repeats until the 25-problem pool is exhausted, then reshuffle if time remains.
3. Child answers via a large text/number input; correct answers advance and increment score; wrong answers show gentle feedback, keep the same problem, and reset the consecutive-correct streak.
4. Rocket visual fills toward a planet over the 5-minute countdown — no numeric clock displayed (FR-006).
5. At 3 consecutive correct answers, a mid-session reward animation plays (FR-007); streak counter resets after the reward fires.
6. When the timer expires, the session saves to `practice_sessions` (score + duration) via API, and the summary screen shows score, formatted duration, and Play again (FR-008).
7. `npm run lint` and `npm run build` pass.

### Key Discoveries:

- Streak state is runtime-only per F-01 plan — not persisted to DB (`context/changes/child-domain-schema/plan.md` line 38).
- `practice_sessions.duration_seconds` has `CHECK (duration_seconds > 0)` — API must enforce minimum 1 second.
- `child_profiles.id = auth.uid()` — session INSERT uses `child_id = auth.uid()` via RLS without custom session logic.
- Index `practice_sessions_child_completed_at_idx` supports last-session lookup (`child_id`, `completed_at DESC`).

## What We're NOT Doing

- New database migrations, tables, or seed changes
- Per-answer persistence or streak history storage
- On-screen number pad or multiple-choice answer UI (text input chosen)
- Numeric countdown clock display (rocket visual only)
- Separate routes for session/summary (`/practice/[slug]`, etc.)
- Subtraction/multiplication sets, parent dashboard, leaderboards
- Automated test suite (no app test runner configured)
- Browser-side Supabase client — session completion uses API route pattern matching auth

## Implementation Approach

Three phases: server data + persistence first, then interactive session core, then gamification polish. SSR loads practice catalog and serializes problems as JSON props into a single `PracticeApp` React island (`client:load`). Client state machine phases: `picker` → `session` → `summary`. Session completion POSTs to `/api/practice/complete` with zod-validated `practice_set_id`, `score`, and `duration_seconds`; the route inserts via cookie SSR Supabase client so RLS applies. Timer-driven session end triggers save then summary transition.

## Critical Implementation Details

**Timer expiry while answering:** When the 5-minute timer reaches zero, immediately end the session — do not accept further answers. Persist score counted so far and elapsed duration (capped at 300 seconds). Transition to summary even if an answer field has unsubmitted text.

**Empty session edge case:** If the timer expires with zero answers submitted, still persist `score: 0` and `duration_seconds: 300` (or actual elapsed ≥ 1) so FR-008 summary and Play again remain coherent.

## Phase 1: SSR Data + Session API

### Overview

Wire server-side data loading for practice sets and problems, add shuffle helper and session constants, and create the completion API route. Update `practice.astro` to fetch and pass serialized props to a minimal `PracticeApp` shell (picker state only).

### Changes Required:

#### 1. Practice constants

**File**: `src/lib/practice/constants.ts`

**Intent**: Centralize session parameters so timer, API validation, and UI share one source of truth.

**Contract**: Export `SESSION_DURATION_SECONDS = 300`, `STREAK_REWARD_THRESHOLD = 3`, `PRACTICE_SET_SLUG = "addition-up-to-10"`.

#### 2. Problem shuffle helper

**File**: `src/lib/practice/shuffle.ts`

**Intent**: Provide Fisher-Yates shuffle for random problem order without repeats within a cycle.

**Contract**: Export `shuffleProblems<T>(problems: T[]): T[]` — returns a new array, does not mutate input.

#### 3. Practice session DTO types

**File**: `src/types.ts` (extend)

**Intent**: Define serializable shapes passed from Astro SSR to the React island (plain objects, no Supabase client types in props).

**Contract**: Add types `PracticeProblemDTO` (`id`, `operand_a`, `operand_b`), `PracticeSetDTO` (`id`, `slug`, `title`), `LastSessionDTO` (`score`, `duration_seconds`, `completed_at`) — fields needed by UI only.

#### 4. Session completion API

**File**: `src/pages/api/practice/complete.ts`

**Intent**: Persist completed practice session to `practice_sessions` using authenticated cookie SSR client.

**Contract**:

1. `export const prerender = false`
2. `POST` only; reject other methods with 405
3. Zod schema: `practice_set_id` (uuid string), `score` (int ≥ 0), `duration_seconds` (int ≥ 1, max 3600 sanity cap)
4. Require `createClient` session — unauthenticated → 401 JSON error
5. `supabase.from("practice_sessions").insert({ child_id: user.id, practice_set_id, score, duration_seconds })` — `child_id` from `user.id` (equals `auth.uid()`)
6. On success → 200 JSON `{ ok: true, session: { score, duration_seconds, completed_at } }`
7. On DB error → 500 JSON generic message (no internal leak)

#### 5. Practice page SSR data loading

**File**: `src/pages/practice.astro`

**Intent**: Replace stub with SSR-fetched practice data and mount `PracticeApp` island.

**Contract**:

1. Keep existing profile + avatar query (`username`, `avatar_id` join — never `password_hash`)
2. Query `practice_sets` selecting `id, slug, title` (all sets for MVP; expect one seeded row)
3. Query `practice_problems` for the `addition-up-to-10` set: `id, operand_a, operand_b`
4. Query latest `practice_sessions` for `user.id`: `score, duration_seconds, completed_at` ordered `completed_at DESC` limit 1
5. Pass props to `<PracticeApp client:load ... />`: `username`, `avatarSlug`, `avatarLabel`, `practiceSets`, `problems`, `lastSession` (nullable)
6. Remove "coming soon" placeholder copy

#### 6. PracticeApp shell

**File**: `src/components/practice/PracticeApp.tsx`

**Intent**: Root React island with state machine scaffold — picker view renders set cards; Start button transitions to `session` state (session UI completed in Phase 2).

**Contract**: Props match SSR pass-through. State: `phase: "picker" | "session" | "summary"`. Picker shows set title and Start CTA. Phase 2 fills `session`; Phase 3 fills `summary`.

### Success Criteria:

#### Automated Verification:

- `src/lib/practice/constants.ts` and `src/lib/practice/shuffle.ts` exist
- `src/pages/api/practice/complete.ts` exists with `prerender = false`
- `npm run lint` passes
- `npm run build` passes

#### Manual Verification:

- Logged-in child at `/practice` sees addition-up-to-10 set card (not "coming soon")
- Unauthenticated `/practice` still redirects to `/auth/signin`
- POST to `/api/practice/complete` without session returns 401 (curl or browser devtools)

**Implementation Note**: After completing this phase and all automated verification passes, pause here for manual confirmation from the human that the manual testing was successful before proceeding to the next phase.

---

## Phase 2: Practice Session Core

### Overview

Implement the active session: problem display, large text answer input, correct/wrong feedback, score tracking, consecutive streak counter, and random-no-repeat problem queue cycling.

### Changes Required:

#### 1. Problem display component

**File**: `src/components/practice/ProblemCard.tsx`

**Intent**: Show current addition problem in child-friendly large typography.

**Contract**: Props: `operandA`, `operandB`. Render as `{a} + {b} = ?` with high contrast, large text (touch-friendly per PRD NFRs). No answer reveal on wrong attempt.

#### 2. Answer input component

**File**: `src/components/practice/AnswerInput.tsx`

**Intent**: Large text/number input for answer submission — touch-friendly despite text-input choice.

**Contract**: Props: `value`, `onChange`, `onSubmit`, `disabled`, `feedback` (`null | "correct" | "wrong"`). `inputMode="numeric"`, `type="text"`, `pattern="[0-9]*"`, large font classes. Submit on Enter and via adjacent button. Disabled when session not active or feedback showing.

#### 3. Session state hook

**File**: `src/components/hooks/usePracticeSession.ts`

**Intent**: Encapsulate session gameplay state: problem queue, score, streak, current problem index, answer handling.

**Contract**:

- Initialize queue from `shuffleProblems(problems)` on session start
- When queue exhausted and time remains, reshuffle remaining pool (new cycle)
- Correct answer: increment `score`, increment `consecutiveCorrect`, advance to next problem, clear input
- Wrong answer: reset `consecutiveCorrect` to 0, show wrong feedback briefly, keep same problem, clear input after feedback
- Expose: `currentProblem`, `score`, `consecutiveCorrect`, `submitAnswer(value: string)`, `feedback`, `isActive`
- Parse answer as integer; non-numeric or empty → treat as wrong (gentle feedback, no throw)

#### 4. PracticeSession view

**File**: `src/components/practice/PracticeSession.tsx`

**Intent**: Compose problem card, answer input, and live score display during active play.

**Contract**: Props from hook + `onSessionEnd(result: { score: number; durationSeconds: number })`. Show current score. Phase 3 adds timer and reward overlay slots.

#### 5. Wire session into PracticeApp

**File**: `src/components/practice/PracticeApp.tsx`

**Intent**: Connect picker Start → active session; manage session start timestamp for duration calculation.

**Contract**: On Start: record `startedAt`, set phase `session`, initialize hook. On session end callback (wired in Phase 3): POST complete API, transition to `summary`. For Phase 2 manual testing only: expose a temporary "End session" dev control or auto-end after N problems — remove before Phase 3 ships (timer replaces it).

### Success Criteria:

#### Automated Verification:

- `npm run lint` passes
- `npm run build` passes

#### Manual Verification:

- Start session shows randomized problems (order differs across restarts)
- Correct answer advances problem and increments score
- Wrong answer keeps same problem, shows gentle feedback, resets streak counter
- No duplicate problems within a shuffle cycle until all 25 shown
- Answer input is large and usable on tablet viewport

**Implementation Note**: After completing this phase and all automated verification passes, pause here for manual confirmation from the human that the manual testing was successful before proceeding to the next phase.

---

## Phase 3: Gamification & Summary

### Overview

Add 5-minute rocket-fill timer, 3-in-a-row reward animation, timer-driven session completion with API persist, and summary screen with Play again.

### Changes Required:

#### 1. Rocket timer component

**File**: `src/components/practice/RocketTimer.tsx`

**Intent**: Visual countdown as rocket filling toward a planet — no numeric clock (FR-006).

**Contract**: Props: `durationSeconds` (300), `startedAt` (epoch ms), `onExpire`. Render rocket SVG (`/catalog/avatars/rocket.svg`) translating or scaling along a track toward a planet/target element. Progress = `elapsed / duration`. No visible digits, countdown text, or clock icon. Call `onExpire` once when elapsed ≥ duration.

#### 2. Streak reward overlay

**File**: `src/components/practice/StreakReward.tsx`

**Intent**: Mid-session celebration when consecutive correct reaches threshold (FR-007).

**Contract**: Props: `visible`, `onComplete`. CSS animation (use `tw-animate-css` utilities or keyframes in component). Auto-dismiss after ~1.5s; parent resets streak counter after animation completes. Non-blocking — session timer continues during animation.

#### 3. Session summary component

**File**: `src/components/practice/SessionSummary.tsx`

**Intent**: Show last completed session results with Play again (FR-008).

**Contract**: Props: `score`, `durationSeconds`, `onPlayAgain`. Display friendly formatted duration (e.g. "5 min" or "4 min 32 sec"). Large score display. Play again resets to `picker` phase (or directly restarts session — either is acceptable if Play again is obvious).

#### 4. Session timer hook

**File**: `src/components/hooks/useSessionTimer.ts`

**Intent**: Drive timer expiry and elapsed duration for API persist.

**Contract**: Props: `durationSeconds`, `active`. Returns `elapsedSeconds`, `isExpired`. `requestAnimationFrame` or `setInterval` (100ms granularity sufficient). `elapsedSeconds` capped at `durationSeconds`.

#### 5. Integrate gamification into PracticeApp

**File**: `src/components/practice/PracticeApp.tsx`

**Intent**: Wire timer expiry → POST `/api/practice/complete` → summary phase. Wire streak threshold → reward animation.

**Contract**:

1. Session start: start timer hook
2. `consecutiveCorrect === STREAK_REWARD_THRESHOLD` → show `StreakReward`, then reset streak to 0
3. Timer expire: disable answers, POST complete with `{ practice_set_id, score, duration_seconds: elapsed }`, on success → `summary` phase with returned data
4. Play again → reset all session state → `picker` or immediate new session
5. Remove any Phase 2 temporary end-session dev control

#### 6. Catalog asset helper (optional)

**File**: `src/lib/catalog-assets.ts` (extend)

**Intent**: Consistent rocket image URL if referenced from multiple components.

**Contract**: Add `rocketImageUrl()` returning `/catalog/avatars/rocket.svg` — or inline the path if single use only.

### Success Criteria:

#### Automated Verification:

- `npm run lint` passes
- `npm run build` passes

#### Manual Verification:

- Rocket visual progresses over 5 minutes with no numeric clock shown
- Reward animation fires on 3 consecutive correct answers (verify by answering correctly 3 times in a row)
- Wrong answer resets streak; reward does not fire until 3 new consecutive correct
- Timer expiry ends session, saves to DB, shows summary with correct score and duration
- Play again starts a fresh session
- Full US-01 flow: login → pick set → play → reward → summary works end-to-end
- `practice_sessions` row visible in Supabase Studio after completion

**Implementation Note**: After completing this phase and all automated verification passes, pause here for manual confirmation from the human that the manual testing was successful before proceeding to the next phase.

---

## Testing Strategy

### Unit Tests:

No app test runner configured — defer automated unit tests. Manual verification covers shuffle distribution and answer parsing during implementation.

### Integration Tests:

None in MVP. API route verifiable manually via authenticated browser session (devtools Network tab on timer expiry).

### Manual Testing Steps:

1. Sign up / sign in as child → land on `/practice`
2. Confirm addition-up-to-10 card visible; click Start
3. Answer 3 problems correctly in a row → reward animation plays
4. Answer wrong → streak resets; same problem remains
5. Wait for timer (or temporarily shorten constant in dev) → summary shows score + time
6. Click Play again → new session with reshuffled problems
7. Sign out and sign in as different child → last session summary reflects own history only (RLS)
8. Tablet viewport: answer input and buttons are tappable

## Performance Considerations

- 25 problems serialized as JSON props — negligible payload
- Timer uses lightweight interval/RAF — no heavy animation libraries (no framer-motion in dependencies)
- Single React island avoids hydration mismatch on `/practice`

## Migration Notes

No migrations. Assumes F-01 applied locally (`npx supabase db reset`) and S-01 auth functional. If `practice_sets` empty, picker shows no sets — verify seed applied.

## References

- PRD US-01, FR-004–FR-008: `context/foundation/prd.md`
- Roadmap S-02: `context/foundation/roadmap.md` lines 78–90
- F-01 schema plan: `context/changes/child-domain-schema/plan.md`
- S-01 practice stub contract: `context/archive/2026-06-28-child-picture-password-account/plan.md` lines 327–333
- Practice stub: `src/pages/practice.astro`
- Seed data: `supabase/seed.sql` lines 43–82

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: SSR Data + Session API

#### Automated

- [x] 1.1 `src/lib/practice/constants.ts` and `shuffle.ts` exist — 0dd7348
- [x] 1.2 `src/pages/api/practice/complete.ts` exists with `prerender = false` — 0dd7348
- [x] 1.3 `npm run lint` passes — 0dd7348
- [x] 1.4 `npm run build` passes — 0dd7348

#### Manual

- [x] 1.5 Logged-in child sees addition-up-to-10 set card (not "coming soon") — 0dd7348
- [x] 1.6 Unauthenticated `/practice` redirects to sign-in — 0dd7348
- [x] 1.7 Unauthenticated POST to `/api/practice/complete` returns 401 — 0dd7348

### Phase 2: Practice Session Core

#### Automated

- [x] 2.1 `npm run lint` passes — 2d0d297
- [x] 2.2 `npm run build` passes — 2d0d297

#### Manual

- [x] 2.3 Start session shows randomized problems — 2d0d297
- [x] 2.4 Correct answer advances and increments score — 2d0d297
- [x] 2.5 Wrong answer keeps problem, shows feedback, resets streak — 2d0d297
- [x] 2.6 No duplicate problems within a shuffle cycle — 2d0d297
- [x] 2.7 Answer input large and usable on tablet viewport — 2d0d297

### Phase 3: Gamification & Summary

#### Automated

- [x] 3.1 `npm run lint` passes — 8492cc4
- [x] 3.2 `npm run build` passes — 8492cc4

#### Manual

- [x] 3.3 Rocket visual progresses with no numeric clock — 8492cc4
- [x] 3.4 Reward animation on 3 consecutive correct — 8492cc4
- [x] 3.5 Wrong answer resets streak before next reward — 8492cc4
- [x] 3.6 Timer expiry saves session and shows summary — 8492cc4
- [x] 3.7 Play again starts fresh session — 8492cc4
- [x] 3.8 Full US-01 flow end-to-end — 8492cc4
- [x] 3.9 `practice_sessions` row in Supabase Studio after completion — 8492cc4
