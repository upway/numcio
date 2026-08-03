# Shorter Practice Session — Plan Brief

> Full plan: `context/changes/shorter-practice-session/plan.md`
> Research: _(none — planned from roadmap S-08 + codebase)_

## What & Why

Shorten the timed practice session from today’s 5-minute rocket timer to **2 minutes (120s)** so sessions feel completable for 7–9 year olds who found 300s too long. Child and guest keep the same streak reward and last-session summary; rocket progress scales with the new duration.

## Starting Point

S-02 introduced a single `SESSION_DURATION_SECONDS = 300` constant consumed by `PracticeApp` for timer, rocket, clamp, and summary. Rocket phases are ratio-based; E2E clock helpers already import the constant. Working tree may already flip the constant to `120` uncommitted.

## Desired End State

A started practice session expires at 120s. Summary duration is clamped to `[1, 120]`. Live comments no longer describe a 300s product session. PRD’s 5–10 minute guidance stays as the longer-term / aspirational target (MVP experiment).

## Key Decisions Made

| Decision            | Choice                                      | Why (1 sentence)                                                                 | Source  |
| ------------------- | ------------------------------------------- | -------------------------------------------------------------------------------- | ------- |
| New duration        | 120 seconds                                 | Roadmap recommendation vs “sessions feel too long”                               | Plan    |
| PRD 5–10 min text   | Leave unchanged (MVP experiment)            | Avoid rewriting foundation docs before playtest validates the shorter cap        | Plan    |
| Scope               | Constant + runtime comments / E2E wording   | Keep blast radius small; archive/PRD stay historical                             | Plan    |
| Streak threshold    | Keep at 3                                   | Isolate duration as the only product knob in this change                         | Plan    |
| Verification depth  | Existing unit + constant-driven E2E         | E2E already tracks the constant; no brittle `=== 120` pin                        | Plan    |

## Scope

**In scope:**

- Set `SESSION_DURATION_SECONDS` to `120`
- Update `rocket-phases` JSDoc examples and mobile E2E “real 300s” comment

**Out of scope:**

- PRD / archive doc rewrites
- Streak threshold or reward UX changes
- API / schema / Zod / per-level duration overrides
- New E2E specs or constant-equality unit pin

## Architecture / Approach

One constant → `PracticeApp` → `useSessionTimer` + `RocketTimer` + `computeSessionDuration` / clamp → guest in-memory or child `POST /api/practice/complete` → `SessionSummary`. No new branches; ratios already scale.

## Phases at a Glance

| Phase | What it delivers                         | Key risk                                      |
| ----- | ---------------------------------------- | --------------------------------------------- |
| 1. Retune session duration | Constant = 120 for child + guest | Too short for some kids to hit streak reward  |
| 2. Align comments & E2E wording | Live docs match 120s             | Leaving stale “300s” comments for next agents |

**Prerequisites:** S-02 practice loop shipped (done)
**Estimated effort:** ~1 short session across 2 phases

## Open Risks & Assumptions

- Product fit: 120s may yield fewer streak rewards; accepted without threshold change
- Historical `practice_sessions` rows may still have duration up to 300 — fine
- Uncommitted working-tree `120` is the intended value if already present

## Success Criteria (Summary)

- Sessions expire at 120s with summary duration ≤ 120
- Child and guest share the shorter window
- Unit + practice mobile E2E still pass without waiting real wall-clock session length
