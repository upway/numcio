# Practice Session Stop — Plan Brief

> Full plan: `context/changes/practice-session-stop/plan.md`
> Research: — (planning-session codebase analysis)

## What & Why

Roadmap slice S-05: a child (or guest) can end a timed practice session at any point by tapping **Stop** — not only when the rocket timer runs out — and see the same last-session summary (score and elapsed time) as a natural session end. Gives young learners an escape hatch without waiting five minutes.

## Starting Point

S-02 shipped `PracticeApp.tsx` with `finishSession` as the sole completion handler, triggered only by `useSessionTimer` expiry at 300s. Score and elapsed duration are already computed at finish time (not hardcoded to full session length). Guest and child persistence branches exist. No Stop control in the UI; a dev-only "End session" button was removed before S-02 shipped.

## Desired End State

During an active session, a **Stop** button sits in a fixed viewport footer — always visible, always tappable (including during streak reward). One tap immediately ends the session and shows `SessionSummary` with the current score and elapsed time. Child sessions persist via existing API; guest sessions stay ephemeral. Unit tests protect partial-duration computation.

## Key Decisions Made

| Decision | Choice | Why (1 sentence) | Source |
|---|---|---|---|
| Stop confirmation | Immediate (no dialog) | Matches play-first UX for ages 7–9; `expiryHandledRef` prevents double-finish | Plan |
| Button placement | Fixed viewport footer | Thumb-reachable on narrow mobile viewports per roadmap touch-friendly requirement | Plan |
| During streak reward | Always enabled | Child can exit even during celebration; overlay is `pointer-events-none` so Stop stays clickable | Plan |
| Testing scope | Unit test + manual | Protect duration math in `test:unit` scope; defer E2E Stop path to keep slice thin | Plan |
| Picker flash fix | Defer | Same async-save quirk affects timer expiry today; out of scope for S-05 | Plan |
| API / schema | No changes | `finishSession` already posts correct partial `duration_seconds` | Research |

## Scope

**In scope:**
- Extract `computeSessionDuration` pure helper + unit tests for partial elapsed times
- Fixed-footer Stop button wired to `finishSession`
- Child and guest mode parity
- Manual verification on desktop + mobile viewports

**Out of scope:**
- Confirmation dialog, hold-to-stop, API/schema changes
- E2E Playwright Stop path
- Picker flash during async save
- Disabling Stop during reward animation

## Architecture / Approach

```
PracticeApp (session phase)
  ├── RocketTimer + PracticeSession (existing)
  ├── StreakReward overlay (pointer-events-none, z-10)
  └── NEW: fixed footer Stop (z-20)
        └── onClick → finishSession()
              ├── computeSessionDuration(startedAt, now, 300)
              ├── persistSession (guest: ephemeral / child: POST complete)
              └── SessionSummary (unchanged)
```

Stop reuses the timer-expiry completion path entirely. Only UI and testable duration extraction are new.

## Phases at a Glance

| Phase | What it delivers | Key risk |
|---|---|---|
| 1. Early-stop duration contract | `computeSessionDuration` helper + unit tests; `finishSession` wired | Regression on timer-expiry duration if wiring wrong |
| 2. Stop button UI | Fixed footer control, session padding, manual verify both modes | Footer obscures Check button without bottom padding |

**Prerequisites:** S-02 complete; local dev + Supabase for child-mode manual verify
**Estimated effort:** ~1 session across 2 phases

## Open Risks & Assumptions

- Immediate Stop may be tapped accidentally by young children — accepted tradeoff vs confirmation friction
- Fixed footer may need safe-area padding on notched devices — verify manually on mobile viewport
- Picker flash during async save remains (shared with timer expiry)

## Success Criteria (Summary)

- Child or guest can tap Stop mid-session and see summary with correct score and partial elapsed time
- Stop works during streak reward and wrong-answer feedback
- Unit tests prove partial durations (e.g. 90s) are not clamped to 300s
