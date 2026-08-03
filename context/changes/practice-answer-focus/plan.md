# Practice Answer Focus Implementation Plan

## Overview

Keep the practice answer field focused through an active timed session so children (and guests) can keep typing without re-tapping after digits, wrong-answer feedback, the next problem, or Check — fixing the soft-keyboard / focus loss caused by disabling the input during wrong feedback.

## Current State Analysis

S-02 ships a controlled text input (`AnswerInput`) with Enter/Check submit. Wrong answers set `feedback = "wrong"` for `WRONG_FEEDBACK_MS` (800ms); `PracticeSession` passes `disabled={!isActive || feedback !== null}`, which drops browser focus and often dismisses the mobile soft keyboard. Correct answers clear and advance immediately without a feedback flash, but tapping Check still moves focus to the button. There is no `autoFocus`, input ref, or `.focus()` anywhere in practice.

`usePracticeSession.submitAnswer` already no-ops while `feedback !== null` or when inactive. Streak reward overlay is `pointer-events-none` and does not steal focus. Stop / expiry call `finishSession`, which ends the session and unmounts the session tree — focus restores must not run after that.

Vitest is **node-only** (`vitest.config.ts`), includes only `*.test.ts`, and has no Testing Library. Practice domain tests live as pure helpers under `src/lib/practice/`. A focus/readOnly **policy helper** fits that pattern; DOM `.focus()` stays thin wiring in `AnswerInput`.

Roadmap S-09 outcome: focus stays after each digit, after wrong-answer feedback, after advancing to the next problem, and after a streak reward; child and guest share the same behavior.

### Key Discoveries:

- Disable gate: `PracticeSession.tsx` → `disabled={!isActive || feedback !== null}` into `AnswerInput.tsx`
- Submit already guarded: `usePracticeSession.ts` early-return when `feedback !== null`
- Session mount: `PracticeApp.startSet` → `setPhase("session")`; AnswerInput mounts then (focus was on Start)
- Inactive gate already includes expiry: `isActive={session.isActive && !timer.isExpired}`
- No existing `readOnly` / focus-test patterns in `src/`

## Desired End State

During an active session (child or guest), the answer input stays focused through typing, Check/Enter submit (correct or wrong), wrong-feedback clear, and next-problem advance — without chasing intentional blur (e.g. dismissing the keyboard or tapping Stop). Soft keyboard on mobile tends to stay up because the input is never `disabled` for feedback. When the session is inactive or ending, no programmatic focus runs.

### Verification:

1. Start session → answer field is focused without a re-tap.
2. Submit wrong via Check → after the flash, field is focused and ready; no re-tap.
3. Submit correct via Check → next problem, field focused; no re-tap.
4. Intentionally dismiss keyboard / tap elsewhere → app does not force focus back until the next lifecycle restore moment (or user re-taps).
5. Stop / timer expiry → no stuck focus fight; summary / inactive state behaves as today.
6. Unit suite covers the focus/readOnly policy helper; existing practice mobile E2E still green as smoke.

## What We're NOT Doing

- Chasing blur while the session is active (no `onBlur` refocus loop)
- Custom number pad / replacing `inputMode="numeric"`
- Changing scoring, streak threshold, feedback duration, or reward overlay behavior
- Introducing jsdom, Testing Library, or `.tsx` component tests for this change
- New Playwright focus assertions / new E2E specs
- Fixing unused `feedback === "correct"` styles (dead path; out of scope)
- Changing Stop button focus behavior beyond “don’t restore answer focus after session ends”
- Per-mode (child vs guest) focus differences — one shared path

## Implementation Approach

Three phases: (1) replace feedback-time `disabled` with `readOnly` so focus/keyboard can stay; (2) add programmatic focus at the locked lifecycle moments inside `AnswerInput` (policy helper for when); (3) unit-test the policy and manually verify soft keyboard on a device. Prefer a small pure helper under `src/lib/practice/` (or colocated next to the hook) so node Vitest can lock the contract without DOM.

## Critical Implementation Details

**User experience / focus:** Restore focus only on session mount, after every submit path (including immediate post-Check), and when wrong feedback clears — never on generic blur. Skip when `disabled` (inactive/expired) or when the input is unmounting because the session ended. Correct answers never set `feedback === "correct"`; post-correct focus is “after advance / after submit,” not after a correct-feedback timeout.

**Timing:** Wrong path clears feedback after 800ms; focus restore for that path belongs when `readOnly` flips off (feedback → null), and also immediately after submit if Check stole focus while the field stayed mounted. Do not call `.focus()` after `finishSession` / summary.

## Phase 1: Answer Input Contract

### Overview

Stop disabling the input during wrong-answer feedback. Keep it focusable via `readOnly` (or equivalent) while submit remains blocked by existing hook guards; `disabled` only when the session is inactive.

### Changes Required:

#### 1. PracticeSession disable vs readOnly wiring

**File**: `src/components/practice/PracticeSession.tsx`

**Intent**: Pass session inactivity as `disabled` only; surface wrong-feedback as `readOnly` (or a dedicated prop) so the input no longer drops focus for the 800ms flash.

**Contract**: `disabled={!isActive}` (remove `feedback !== null` from the disabled expression). Pass `readOnly={feedback !== null}` (or `feedback === "wrong"`) into `AnswerInput`. Do not change score/streak/problem rendering.

#### 2. AnswerInput readOnly support

**File**: `src/components/practice/AnswerInput.tsx`

**Intent**: Honor `readOnly` on the text input so the field stays focusable during wrong feedback; keep Enter/Check from mutating or submitting while read-only / disabled.

**Contract**: New `readOnly` prop (boolean). Apply HTML `readOnly` on the `<input>`. Keep `disabled` for inactive sessions. Check button should not submit while `disabled || readOnly` (disabled attribute and/or no-op). Enter handler must not call `onSubmit` when `disabled || readOnly`. Visual “locked” treatment during wrong feedback may reuse existing feedback border/message; do not rely on `disabled` opacity for the feedback window. Optional: `aria-readonly` if useful for AT — not required if native `readOnly` is set.

### Success Criteria:

#### Automated Verification:

- `PracticeSession` no longer sets `disabled` from `feedback !== null`
- `AnswerInput` accepts and applies `readOnly` during wrong feedback
- Lint passes: `npm run lint`
- Unit tests pass: `npm run test:unit` (existing suite; policy tests land in Phase 3)

#### Manual Verification:

- Dev session: submit a wrong answer → input does not go fully disabled-looking in a way that drops focus; “Not quite” message still shows; cannot successfully submit again until the flash ends
- Soft keyboard on a phone/emulator: wrong answer does not dismiss the keyboard solely because of `disabled`

**Implementation Note**: After completing this phase and all automated verification passes, pause here for manual confirmation from the human that the manual testing was successful before proceeding to the next phase. Phase blocks use plain bullets — the corresponding `- [ ]` checkboxes for these items live in the `## Progress` section at the bottom of the plan.

---

## Phase 2: Programmatic Focus

### Overview

Focus the answer field at session mount, after wrong feedback clears, after correct advance, and after every submit path — without chasing blur, and without focusing when the session is inactive or ending.

### Changes Required:

#### 1. Focus / readOnly policy helper

**File**: `src/lib/practice/answer-input-focus.ts` (name may vary; keep under `src/lib/practice/`)

**Intent**: Encode the locked “when to focus / when readOnly” rules as a pure function(s) so node unit tests can lock the contract without jsdom.

**Contract**: Export a small API that, given session signals (`isActive`, `feedback`, lifecycle event kind such as `session-mount` | `after-submit` | `wrong-feedback-cleared` | `blur`), returns whether to call focus and/or whether the input should be read-only. Blur events must never request focus. Inactive / non-session signals must never request focus. Wrong feedback ⇒ readOnly true; inactive ⇒ disabled handled by caller, not focus.

#### 2. AnswerInput ref + focus wiring

**File**: `src/components/practice/AnswerInput.tsx`

**Intent**: Own the input ref and call `.focus()` when the policy says so for mount, post-submit, and wrong-feedback clear.

**Contract**: `useRef` on the `<input>`. On mount (when not disabled), focus per policy. When `readOnly` transitions from true → false (wrong feedback cleared), focus if still active. After `onSubmit` is invoked from Enter or Check, restore focus on the next tick / microtask if still mounted and not disabled — covering Check focus steal on both correct and wrong paths. Do **not** add an `onBlur` listener that refocuses. Do not focus when `disabled` is true.

#### 3. PracticeSession / App — no blur chase

**File**: `src/components/practice/PracticeSession.tsx` (and only `PracticeApp.tsx` if a prop is strictly required)

**Intent**: Keep orchestration thin; prefer local AnswerInput effects over App-level focus nudges.

**Contract**: Default: no `PracticeApp` changes. If mount timing needs an explicit “session active” signal beyond existing props, pass only what AnswerInput already has (`disabled` / `readOnly` / `feedback`). Do not subscribe to blur in App.

### Success Criteria:

#### Automated Verification:

- Focus policy helper exists under `src/lib/practice/` and encodes: no focus on blur; no focus when inactive; focus allowed for session-mount, after-submit, wrong-feedback-cleared
- Lint passes: `npm run lint`
- Unit tests pass: `npm run test:unit` (policy tests may land with Phase 3 if added in the same PR wave — prefer writing them as soon as the helper exists)

#### Manual Verification:

- Start session → answer field focused without tapping it
- Wrong via Check → after flash, can type next digits without re-tapping
- Correct via Check → next problem, can type without re-tapping
- Tap Stop or wait for expiry → no focus fight; summary still works
- Dismiss soft keyboard intentionally → app does not immediately force it back

**Implementation Note**: After completing this phase and all automated verification passes, pause here for manual confirmation from the human that the manual testing was successful before proceeding to the next phase.

---

## Phase 3: Verify Focus Policy

### Overview

Lock the focus/readOnly policy with node unit tests; keep existing mobile E2E as smoke only; confirm soft-keyboard retention on a real device.

### Changes Required:

#### 1. Policy unit tests

**File**: `src/lib/practice/answer-input-focus.test.ts` (match helper name)

**Intent**: Cover the locked decision matrix without DOM or Playwright focus assertions.

**Contract**: Cases at minimum — (1) blur never requests focus; (2) inactive never requests focus; (3) session-mount requests focus when active; (4) after-submit requests focus when active; (5) wrong-feedback-cleared requests focus when active; (6) readOnly true iff feedback present (or wrong); (7) readOnly false when feedback null. Keep tests parametric/pure.

#### 2. No new focus E2E

**File**: `tests/e2e/practice-mobile.spec.ts` (no change expected)

**Intent**: Leave mobile smoke as regression smoke for the practice path; do not add `toBeFocused` / keyboard assertions.

**Contract**: Existing spec continues to pass. Do not add focus-specific Playwright steps in this change.

### Success Criteria:

#### Automated Verification:

- New policy unit tests pass: `npm run test:unit`
- Full unit suite green: `npm run test:unit`
- Lint passes: `npm run lint`
- Practice mobile E2E still green (smoke): project’s usual practice-mobile Playwright entry for `tests/e2e/practice-mobile.spec.ts`

#### Manual Verification:

- On a real phone or emulator: start session, answer wrong then correct via Check, confirm soft keyboard stays up and typing continues without re-tapping the field
- Child and guest both behave the same (spot-check one of each, or one path if guest shares the island)

**Implementation Note**: After completing this phase and all automated verification passes, pause here for manual confirmation from the human that the manual testing was successful before proceeding.

---

## Testing Strategy

### Unit Tests:

- Pure focus/readOnly policy helper — lifecycle matrix above
- No requirement to pin DOM `.focus()` calls in unit tests

### Integration Tests:

- None — no API/schema change

### Manual Testing Steps:

1. Start a child session → confirm answer field focused
2. Tap Check with a wrong answer → wait for flash → type without re-tapping
3. Tap Check with a correct answer → type next answer without re-tapping
4. Dismiss the soft keyboard → confirm it does not immediately pop back; re-tap once is OK
5. Stop mid-session → summary; no stuck keyboard fight
6. Optional guest session smoke — same focus behavior
7. Confirm streak reward overlay can appear without blocking continued focused typing

## Performance Considerations

Negligible — a few `.focus()` calls per answer; no extra network or render loops. Avoid focus-on-every-keystroke or blur listeners.

## Migration Notes

None — client-only UX. No DB or API migration.

## References

- Roadmap: `context/foundation/roadmap.md` (S-09)
- Change: `context/changes/practice-answer-focus/change.md`
- Answer UI: `src/components/practice/AnswerInput.tsx`
- Disable wiring: `src/components/practice/PracticeSession.tsx`
- Submit guards: `src/components/hooks/usePracticeSession.ts`
- Session orchestration: `src/components/practice/PracticeApp.tsx`
- Prior disable-during-feedback contract: `context/archive/2026-06-28-addition-practice-session/plan.md`
- Vitest node env: `vitest.config.ts`

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Answer Input Contract

#### Automated

- [x] 1.1 `PracticeSession` no longer sets `disabled` from `feedback !== null` — eacc730
- [x] 1.2 `AnswerInput` accepts and applies `readOnly` during wrong feedback — eacc730
- [x] 1.3 Lint passes: `npm run lint` — eacc730
- [x] 1.4 Unit tests pass: `npm run test:unit` (existing suite; policy tests land in Phase 3) — eacc730

#### Manual

- [x] 1.5 Dev session: wrong answer keeps input focusable; feedback message still shows; second submit blocked until flash ends — eacc730
- [x] 1.6 Soft keyboard on phone/emulator: wrong answer does not dismiss keyboard solely due to `disabled` — eacc730

### Phase 2: Programmatic Focus

#### Automated

- [x] 2.1 Focus policy helper under `src/lib/practice/` encodes no focus on blur/inactive; focus for session-mount, after-submit, wrong-feedback-cleared — 0b35889
- [x] 2.2 Lint passes: `npm run lint` — 0b35889
- [x] 2.3 Unit tests pass: `npm run test:unit` — 0b35889

#### Manual

- [x] 2.4 Start session → answer field focused without tapping — 0b35889
- [x] 2.5 Wrong via Check → after flash, type without re-tapping — 0b35889
- [x] 2.6 Correct via Check → next problem, type without re-tapping — 0b35889
- [x] 2.7 Stop or expiry → no focus fight; summary works — 0b35889
- [x] 2.8 Intentional keyboard dismiss → app does not immediately force focus back — 0b35889

### Phase 3: Verify Focus Policy

#### Automated

- [x] 3.1 New policy unit tests pass: `npm run test:unit` — ca61af5
- [x] 3.2 Full unit suite green: `npm run test:unit` — ca61af5
- [x] 3.3 Lint passes: `npm run lint` — ca61af5
- [x] 3.4 Practice mobile E2E still green (`tests/e2e/practice-mobile.spec.ts` path) — ca61af5

#### Manual

- [x] 3.5 Real phone/emulator: wrong then correct via Check; soft keyboard stays; no re-tap — ca61af5
- [x] 3.6 Child and guest same focus behavior (spot-check) — ca61af5
