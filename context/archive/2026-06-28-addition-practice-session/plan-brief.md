# Addition Practice Session — Plan Brief

> Full plan: `context/changes/addition-practice-session/plan.md`

## What & Why

numcio's north-star slice (S-02): a logged-in child picks addition-up-to-10, plays a 5-minute timed exercise with streak-based micro-rewards, and sees their score and duration afterward. This proves the core hypothesis — a 7–9 year old will finish because practice feels like play, not homework.

## Starting Point

F-01 landed schema + 25 seeded problems + `practice_sessions` table. S-01 delivered child auth; `/practice` is a protected stub showing avatar + "coming soon". No practice UI, API routes, timer, or streak logic exist. Domain types in `src/types.ts` are unused.

## Desired End State

Child logs in → picks addition-up-to-10 → answers problems for 5 minutes with a rocket-filling visual timer → earns a celebration at 3 correct in a row → timer ends → summary shows score + time + Play again. Session persists to `practice_sessions` for FR-008.

## Key Decisions Made

| Decision | Choice | Why (1 sentence) | Source |
|---|---|---|---|
| Session end condition | 5-minute countdown | Matches PRD 5–10 min session target; roadmap open unknown resolved | Plan |
| Problem sampling | Random shuffle, no repeats per cycle | Variety without immediate repeats; reshuffle when pool exhausted | Plan |
| Answer input | Large text/number input | User choice; styled touch-friendly despite not using numpad | Plan |
| Wrong answer | Keep problem; reset streak | Gentle retry preserves flow; FR-007 streak still meaningful | Plan |
| Rocket timer | Rocket fills toward planet over 5 min | Visual progress without numeric clock (FR-006) | Plan |
| Navigation | Single `/practice` React state machine | Simplest routing; middleware already protects prefix | Plan |
| Summary UX | Immediate on timer end + Play again | Clear session closure with easy replay | Plan |
| Session persist | POST `/api/practice/complete` API route | Matches existing auth POST + cookie SSR pattern; no browser Supabase client | Plan |
| Data changes | None | F-01 schema sufficient | Research |

## Scope

**In scope:**
- SSR load practice sets, problems, last session on `/practice`
- React `PracticeApp` island: picker → session → summary
- 5-min timer, rocket visual, 3-in-a-row reward animation
- Score + duration persist to `practice_sessions`
- Play again flow

**Out of scope:**
- New migrations, per-answer history, streak storage
- Number pad / multiple-choice UI, numeric clock display
- Additional practice sets, subtraction/multiplication
- Automated test suite

## Architecture / Approach

```
practice.astro (SSR)
  ├─ fetch practice_sets, practice_problems, last practice_sessions
  └─ <PracticeApp client:load props={...} />
        ├─ picker → session (usePracticeSession hook + useSessionTimer)
        │     ├─ ProblemCard + AnswerInput
        │     ├─ RocketTimer (visual only)
        │     └─ StreakReward at 3 consecutive correct
        └─ timer expire → POST /api/practice/complete → SessionSummary
```

Streak counter and timer state are client-only. Only final `score` + `duration_seconds` hit the database.

## Phases at a Glance

| Phase | What it delivers | Key risk |
|---|---|---|
| 1. SSR data + session API | Data loading, shuffle helper, complete API, picker shell | API auth/RLS miswire blocks persist |
| 2. Practice session core | Problem display, answer flow, scoring, streak logic | Wrong-answer UX too harsh for ages 7–9 |
| 3. Gamification & summary | Rocket timer, reward animation, summary + Play again | Timer expiry race with in-flight answer |

**Prerequisites:** F-01 migrated + seeded locally; S-01 auth working; Docker Supabase for manual DB verify
**Estimated effort:** ~2–3 sessions across 3 phases

## Open Risks & Assumptions

- Text input (not numpad) may be less ideal on tablets — mitigated by large styling and `inputMode="numeric"`
- 5-minute sessions may yield low scores for slower children — acceptable for MVP validation
- No automated tests — manual checklist is the verification gate

## Success Criteria (Summary)

- Child completes US-01 flow end-to-end without adult help
- Rocket timer visible with no numeric clock; reward fires at 3-in-a-row
- Last session summary shows score and duration; Play again works
- `npm run lint` and `npm run build` pass
