# Child Performance Stats — Plan Brief

> Full plan: `context/changes/child-performance-stats/plan.md`
> Research: `context/changes/child-performance-stats/research.md`

## What & Why

Logged-in kids need more than last-five trip cards: they should see how many answers were good vs misses, how their best trips and tiers compare, whether the same tier is improving, and one encouraging coach line — still kid-readable, never grades or a parent dashboard (roadmap S-11 / FR-008).

## Starting Point

S-10 `/progress` is Astro SSR with avatar greeting and five trip cards (score + set title). Sessions store score and duration only; wrongs are detected in-session but never persisted; no aggregates or praise on progress.

## Desired End State

On `/progress`, a child with trips sees praise under “Hi”, a Mission badges strip (best trip with set title, tier bests, up-only same-tier trend), and good/misses on cards when `wrong_count` exists. Empty and guest behavior stay as S-10.

## Key Decisions Made

| Decision | Choice | Why (1 sentence) | Source |
| -------- | ------ | ---------------- | ------ |
| Good vs bad metric | Counts via `wrong_count`; good = `score` | Enough for kid UI without % or per-answer table | Research |
| Best streak | Deferred | Not persisted; reward resets at 3 | Research |
| Best trip window | All-time max + set title on badge | Honest PB with tier context | Plan |
| Trend | Same-tier, +1 or more, up-only | Avoids mixed-tier noise and “worse” cues | Research + Plan |
| Good/miss copy | “good” · “misses” | Clear allow-list wording | Plan |
| Good/miss placement | Trip cards only | Keeps badge strip score-focused | Plan |
| Mostly-good praise | Newest trip: 0 misses (score≥1) or score ≥ 2× misses | Testable; null wrong_count skips to effort | Plan |
| Praise surface | Progress only | Tight slice; summary unchanged | Plan |
| Presentation | Praise + one Mission badges strip + cards | Extends S-10 language; not a dashboard | Research |

## Scope

**In scope:** `wrong_count` migration + finish path; progress DTO/list; stats/praise mappers + tests; `/progress` praise, badges, card counts.

**Out of scope:** accuracy %, streak records, charts, summary praise/counts, parent/leaderboards, duration on cards, down cues, Level 1–3 labels, guest progress.

## Architecture / Approach

Child finish path tallies wrongs into `practice_sessions.wrong_count`. Progress loads a wider own-session set, runs pure helpers for best/tier/trend/praise, keeps last-5 cards, and renders everything in Astro SSR (no new island).

## Phases at a Glance

| Phase | What it delivers | Key risk |
| ----- | ---------------- | -------- |
| 1. Persist wrong answers | Column + scoring + complete API | Client-trusted counts; migration nulls |
| 2. Stats + praise mappers | Pure helpers + unit tests | Wrong trend/praise edge cases |
| 3. Progress UI | Praise, badges, card good/misses | Adult-analytics drift / ban-list copy |

**Prerequisites:** S-10 done; local Supabase for migration/manual check.
**Estimated effort:** ~2–3 sessions across 3 phases.

## Open Risks & Assumptions

- Pre-migration rows never get good/misses (by design).
- All-time best may stay an easy Warm-up haul — accepted with set title on the badge.
- MVP assumes low session volume per child for an unpaginated wider fetch.

## Success Criteria (Summary)

- Child sees good/misses on new trips and never shame copy on high misses.
- Mission badges and one praise line reflect score-based improvement without charts or %.
- Guests and empty state behave exactly as S-10.
