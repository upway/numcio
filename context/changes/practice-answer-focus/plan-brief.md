# Practice Answer Focus — Plan Brief

> Full plan: `context/changes/practice-answer-focus/plan.md`
> Roadmap: S-09 in `context/foundation/roadmap.md`

## What & Why

Keep the answer field focused during an active timed practice session so 7–9 year olds (and guests) can keep typing without re-tapping after each digit, wrong-answer feedback, next problem, or Check. Today, wrong-answer feedback **disables** the input for 800ms, which drops focus and often dismisses the soft keyboard.

## Starting Point

`AnswerInput` is a controlled text field with Enter/Check submit. `PracticeSession` sets `disabled={!isActive || feedback !== null}`. There is no autofocus or refocus. Child and guest share the same island. Vitest is node-only — no component/focus test harness yet.

## Desired End State

During an active session, the input stays focused through typing, Check/Enter (correct or wrong), wrong-feedback clear, and next-problem advance. Intentional blur is respected. Soft keyboard tends to stay up because feedback no longer uses `disabled`. Inactive / Stop / expiry do not fight focus.

## Key Decisions Made

| Decision | Choice | Why (1 sentence) | Source |
| -------- | ------ | ---------------- | ------ |
| Wrong-feedback lock | `readOnly` (not `disabled`) | Keeps focus/keyboard while submit stays guarded | Plan |
| When to focus | Mount + wrong-clear + correct advance + after every submit | Covers Check steal and S-09 lifecycle moments | Plan |
| Blur policy | Do not chase blur | Respects intentional keyboard dismiss / leave-field | Plan |
| Testing | Pure policy unit tests + existing E2E smoke; manual soft keyboard | Fits node Vitest; avoids flaky focus E2E | Plan |
| Scope | Shared child/guest path; no numpad / no jsdom | Matches roadmap; keeps change LOW | Roadmap / Plan |

## Scope

**In scope:** `readOnly` during wrong feedback; programmatic focus at locked moments; pure focus/readOnly policy helper + unit tests; manual soft-keyboard check.

**Out of scope:** Blur-chase loops; custom keypad; jsdom/RTL; new focus E2E; scoring/streak/reward changes; dead `feedback === "correct"` styles.

## Architecture / Approach

Own the input ref in `AnswerInput`. `PracticeSession` passes `disabled={!isActive}` and `readOnly` from feedback. A small pure helper under `src/lib/practice/` decides when to focus / when readOnly; AnswerInput calls `.focus()` only when that policy allows. `usePracticeSession` submit guards stay the source of truth for ignoring double-submit.

## Phases at a Glance

| Phase | What it delivers | Key risk |
| ----- | ---------------- | -------- |
| 1. Answer Input Contract | `readOnly` during wrong flash; `disabled` only when inactive | Visual/submit lock must still feel blocked without `disabled` |
| 2. Programmatic Focus | Focus on mount / post-submit / wrong-clear; no blur chase | Must not focus after Stop/expiry/unmount |
| 3. Verify Focus Policy | Node unit matrix + E2E smoke + device soft-keyboard check | Soft keyboard retention only proven manually |

**Prerequisites:** S-02 practice session loop (shipped).
**Estimated effort:** ~1–2 sessions across 3 small phases.

## Open Risks & Assumptions

- Some mobile browsers may still dismiss the keyboard on Check tap even with `readOnly`; post-submit `.focus()` is the mitigation — verify on a real device.
- Extracting a pure policy helper assumes implementers keep DOM wiring thin; do not introduce jsdom for this change.

## Success Criteria (Summary)

- Kids can answer continuously without re-tapping the field after wrong or correct Check.
- Soft keyboard stays available through wrong feedback on a real device.
- Intentional dismiss / Stop still work; unit policy tests guard regressions.
