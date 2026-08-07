---
date: 2026-08-04T19:25:15+02:00
researcher: Cursor Agent
git_commit: f79da8a61d032d98d08709d7338f7fd0e1202522
branch: main
repository: numcio
topic: "Child performance stats (S-11) — plan-ready research: metrics, data gaps, presentation, boundaries"
tags: [research, codebase, child-performance-stats, progress, practice_sessions, trips, rocket, streak, accuracy, levels]
status: complete
last_updated: 2026-08-04
last_updated_by: Cursor Agent
last_updated_note: "Added plan locks: good/bad response counts + kid praise lines on performance stats"
---

# Research: Child performance stats (S-11)

**Date**: 2026-08-04T19:25:15+02:00
**Researcher**: Cursor Agent
**Git Commit**: f79da8a61d032d98d08709d7338f7fd0e1202522
**Branch**: main
**Repository**: numcio

## Research Question

Plan-ready research for `/10x-plan child-performance-stats` (roadmap S-11): which kid-readable “demanding” performance stats to show on progress (accuracy, best streak, level comparison, trend vs recent trips); whether `practice_sessions` already stores enough; how to present them without breaking S-10 trip-card language; and which parked boundaries must stay parked.

## Summary

**S-10 base is ready to extend.** `/progress` is Astro SSR (no islands): dual auth gate, avatar + “Hi, {username}!”, last-5 trip cards (set title + “problems solved”), guests excluded. No aggregate UI exists yet.

**v1 metrics:** (1) **good vs bad responses** per trip (and optionally on the badge strip) — requires migration + finish-path, (2) **best trip**, (3) **Warm-up / Practice / Challenge best hauls**, (4) **same-tier up-only trend**, (5) **kid praise / effort lines** driven by those stats (e.g. “You’re doing great!” / “You’re working hard — keep practicing!”). One “Mission badges” strip above the trip list — not charts, not a dashboard.

**Needs persistence in this slice:** wrong/attempt counts so progress can show **good answers** (correct = today’s `score`) vs **bad answers** (misses). Best streak still deferred (runtime-only; reward resets at 3) unless plan expands scope. Minimal columns: `wrong_count` (or `answers_submitted`) — optional later `best_streak` / `max_consecutive_correct`. Same client-trust model as score (F6).

**Never:** accuracy %, grades, “Level 1–3”, leaderboards, parent dashboard, dense adult history, duration on trip cards, down-arrow “worse” cues, labels like “accuracy” / “error rate”, shame/punitive copy.

**Roadmap word map:** accuracy → **good/bad response counts** (kid copy, not %) + praise when mostly good; best streak → defer; level compare → tier bests; trend → same-tier up-only (+ “keep practicing” when flat/no up).

## Detailed Findings

### 1. S-10 progress surface (extend, don’t replace)

| Concern | Location | Behavior |
|---|---|---|
| Auth (middleware) | [`middleware.ts`](https://github.com/upway/numcio/blob/f79da8a61d032d98d08709d7338f7fd0e1202522/src/middleware.ts#L4-L5) | `PROTECTED_ROUTES = ["/progress"]` |
| Auth (page) | [`progress.astro:9-12`](https://github.com/upway/numcio/blob/f79da8a61d032d98d08709d7338f7fd0e1202522/src/pages/progress.astro#L9-L12) | Redirect if `!user` |
| SSR load | [`progress.astro:16-37`](https://github.com/upway/numcio/blob/f79da8a61d032d98d08709d7338f7fd0e1202522/src/pages/progress.astro#L16-L37) | Profile + avatar + `listChildSessions` |
| UI | [`progress.astro:41-93`](https://github.com/upway/numcio/blob/f79da8a61d032d98d08709d7338f7fd0e1202522/src/pages/progress.astro#L41-L93) | Pure Astro — **no React island** |
| List helper | [`list-child-sessions.ts`](https://github.com/upway/numcio/blob/f79da8a61d032d98d08709d7338f7fd0e1202522/src/lib/practice/list-child-sessions.ts) | `PROGRESS_HISTORY_LIMIT = 5`; score + title only |
| DTO | [`types.ts` ProgressSessionDTO](https://github.com/upway/numcio/blob/f79da8a61d032d98d08709d7338f7fd0e1202522/src/types.ts) | Distinct from `LastSessionDTO` |
| Topbar | [`Topbar.astro`](https://github.com/upway/numcio/blob/f79da8a61d032d98d08709d7338f7fd0e1202522/src/components/Topbar.astro) | Progress link logged-in only |
| Summary CTA | [`SessionSummary.tsx`](https://github.com/upway/numcio/blob/f79da8a61d032d98d08709d7338f7fd0e1202522/src/components/practice/SessionSummary.tsx) | “See my progress” (child); signup (guest) |

**Trip card shows:** rocket icon, `practice_set_title`, score + “problems solved”. **Not shown:** date, duration, accuracy, streak.

**Empty copy:** “No trips yet!” / “Finish a practice session…” / “Go practice”.

**Set labels in product:** Warm-up / Practice / Challenge ([`seed.sql:44-66`](https://github.com/upway/numcio/blob/f79da8a61d032d98d08709d7338f7fd0e1202522/supabase/seed.sql#L44-L66)) — not “Level 1–3”.

**S-11 must not break:** dual gate; guest nav/CTA; last-5 trip semantics; no duration on cards; kid tone (trips/wins/rocket); avatar greeting; separate DTOs; SSR auth/empty/list behavior.

### 2. Data & persistence gaps

**Schema** ([`child_domain_schema.sql:132-156`](https://github.com/upway/numcio/blob/f79da8a61d032d98d08709d7338f7fd0e1202522/supabase/migrations/20260627120000_child_domain_schema.sql#L132-L156)): `id`, `child_id`, `practice_set_id`, `score` (≥0), `duration_seconds` (>0), `completed_at`. Index `(child_id, completed_at DESC)`. RLS: authenticated SELECT/INSERT own only.

**Complete path** ([`complete.ts:7-64`](https://github.com/upway/numcio/blob/f79da8a61d032d98d08709d7338f7fd0e1202522/src/pages/api/practice/complete.ts#L7-L64)): inserts `score` + `duration_seconds` only. Guests skip API.

**Score meaning** ([`scoring.ts:23-36`](https://github.com/upway/numcio/blob/f79da8a61d032d98d08709d7338f7fd0e1202522/src/lib/practice/scoring.ts#L23-L36)): correct → score+1, streak+1; wrong → score unchanged, streak→0. **Wrongs/attempts never tallied.** No answer tables.

**Streak:** in-memory `consecutiveCorrect` only; reward completion calls `resetStreak()` ([`PracticeApp.tsx`](https://github.com/upway/numcio/blob/f79da8a61d032d98d08709d7338f7fd0e1202522/src/components/practice/PracticeApp.tsx)); threshold 3; **peak never tracked or persisted.** Domain schema intentionally omitted streak/per-answer storage.

#### Computable today vs needs persistence

| Metric | Today | Needs |
|---|---|---|
| Good / bad responses (counts) | **No** | Persist `wrong_count` (good = `score`) + finish API — **in S-11 plan** |
| Accuracy % (correct/attempted) | **No** | Same data as above — **do not ship as %** |
| Best streak (session/lifetime peak) | **No** | Track + persist peak (before reward reset) + finish API — **still deferred** |
| Level comparison (score by set) | **Yes** | Aggregate query/join (beyond limit-5 for true bests) |
| Trend vs recent trips (score) | **Yes** | Query last N; prefer same-set filter |

**Caveats:** trend = throughput not accuracy; mixing tiers confounds trend; duration historically mixed (≤300 vs ≤120) — prefer score; guests absent; client score trust (archive F6) carries to any new fields.

**Columns for plan (good/bad responses in S-11):** prefer session aggregates over a per-answer table:

| Column | Purpose |
|---|---|
| `wrong_count` (smallint ≥ 0) | Bad responses; good = existing `score` |
| *or* `answers_submitted` | Then bad = `answers_submitted - score` (must stay consistent) |

Optional later (not required for good/bad): `best_streak` / `max_consecutive_correct`.

**Finish path:** tally wrongs in `applyAnswer` / `usePracticeSession`; pass through `persistSession` + `completeSessionSchema` + insert. Historical rows: null/omit good-bad UI (or treat missing as “unknown”) — cannot backfill.

### 3. Kid metric vocabulary & presentation

**Established metaphors:** trips / wins (`progress.astro`); rocket (`RocketTimer` + trip card SVG); problems solved (summary + cards); stars / “3 in a row!” (`StreakReward`); tiers Warm-up/Practice/Challenge; avatar + Hi.

**Mid-session outlier:** PracticeSession still says “Score:” / “Streak:” — S-11 progress copy should follow trip cards, not that chrome.

#### Per-candidate verdict

| Roadmap candidate | Computable? | Kid framing | Risk | S-11 v1 |
|---|---|---|---|---|
| Accuracy → good/bad responses | No until persist | Counts only: **good answers** / **misses** (or soft “oops”); never %, “accuracy”, “X of Y right” as a grade | Medium if framed as failure; low if celebratory + balanced | **Include** — persist + show on trip cards (and optional badge) |
| Best streak | No (not persisted; reset at 3) | Later: “star bursts” / “3 in a row” counts | Medium as records | **Defer** |
| Level comparison | Yes | Tier bests; “Not flown yet”; ban Level 1–3 | Medium if “worse at Challenge” | **Include** |
| Trend | Yes (same-tier) | “Farther than last Warm-up trip!”; ↑ only | Medium with ↓ | **Include** up-only |
| Best trip (throughput) | Yes | “Best trip: **12** problems solved” | Low | **Include** |

#### Presentation pattern

One composition on `/progress`:

1. Avatar + Hi (unchanged)
2. **One praise / coach line** under the greeting (stats-driven — see table below)
3. **One** “Mission badges” glass strip (same `rounded-xl border-white/10 bg-white/5` language as cards)
4. Existing “Your recent trips” list (optional ↑ on newest card only when trend fires)

| Badge / card / line | Copy seed |
|---|---|
| Praise — strong (mostly good) | “You’re doing great!” / “Hey — you’re doing really well!” |
| Praise — effort (any trips / flat trend) | “You’re working hard. Keep practicing!” |
| Praise — up trend | “You’re getting better — keep flying!” (pairs with trend badge) |
| Best trip | “Best trip: **12** problems solved” |
| Tier bests | “Warm-up **14** · Practice **9** · Challenge —” |
| Trend | “Farther than last Warm-up trip!” |
| Good / bad (trip card) | “**12** good · **3** misses” (or “oops”) under/ beside problems solved — only when `wrong_count` present |

**Praise selection (plan lock — pick one line, not a wall of text):**

| Condition (priority high → low) | Line |
|---|---|
| Same-tier up trend fires | “You’re getting better — keep flying!” |
| Recent trip(s) mostly good (e.g. good ≥ ~2× misses, or misses = 0 with score ≥ 1) | “You’re doing great!” |
| Has ≥1 trip (fallback) | “You’re working hard. Keep practicing!” |
| 0 sessions | Keep empty-state copy only — no praise strip |

Never rotate into “you’re not doing well” / “try harder because you missed a lot.” High misses → still use the **effort** line, not a grade-shame line.

**Data gates:** 0 sessions → empty state only; 1 session → best + praise (effort or great); ≥2 same-tier → trend + matching praise; pre-migration trips → hide good/bad line (score-only cards stay valid); praise still works from score/trend alone.

**Ban-list:** accuracy, %, grade, rank, leaderboard, Level 1/2/3, “worse”, red ↓, “wrong answers”, “failed”, “you’re bad at…”.  
**Allow-list:** trip, rocket, problems solved, **good**, **misses** / soft “oops”, Warm-up/Practice/Challenge, farther, best haul, Not flown yet, **you’re doing great**, **working hard**, **keep practicing**, keep flying.

**S-10 vs S-11:** S-10 banned accuracy % and charts — still binding. S-11 adds **counts of good vs bad responses**, **praise/effort coach lines**, plus richer score comparisons — still not school % metrics. Today the app only has mid-session “Great job!” on streaks; progress has **no** praise yet — S-11 adds it.

### 4. Product / parked boundaries

**Hard constraints:** ages 7–9 kid-readable; FR-008 framing (extend deferred history carefully); guest vs child only — no parent role; progress logged-in only; no parent dashboard, leaderboards, social; trip language over analytics vocabulary; client scores trusted for MVP (F6).

**S-10 deferrals S-11 picks up:** accuracy intent as **good/bad response counts** (with persist), aggregates/comparisons, trend beyond bare cards — still **not** charts. Best streak remains deferred unless plan expands.

**Must NOT unpark:** parent dashboard (NUM-10); full adult success history / retention analytics / parent reporting; leaderboards (NUM-11); guest progress persistence; infinite ledger / dense tables.

## Code References

- [`src/pages/progress.astro:9-93`](https://github.com/upway/numcio/blob/f79da8a61d032d98d08709d7338f7fd0e1202522/src/pages/progress.astro#L9-L93) — auth, empty/trips UI
- [`src/lib/practice/list-child-sessions.ts:7-68`](https://github.com/upway/numcio/blob/f79da8a61d032d98d08709d7338f7fd0e1202522/src/lib/practice/list-child-sessions.ts#L7-L68) — limit 5; score + title select
- [`src/pages/api/practice/complete.ts:7-64`](https://github.com/upway/numcio/blob/f79da8a61d032d98d08709d7338f7fd0e1202522/src/pages/api/practice/complete.ts#L7-L64) — persist score + duration only
- [`src/lib/practice/scoring.ts:23-36`](https://github.com/upway/numcio/blob/f79da8a61d032d98d08709d7338f7fd0e1202522/src/lib/practice/scoring.ts#L23-L36) — correct-only score; no attempt tally
- [`src/middleware.ts:4-5`](https://github.com/upway/numcio/blob/f79da8a61d032d98d08709d7338f7fd0e1202522/src/middleware.ts#L4-L5) — `/progress` protected
- [`supabase/migrations/20260627120000_child_domain_schema.sql:132-156`](https://github.com/upway/numcio/blob/f79da8a61d032d98d08709d7338f7fd0e1202522/supabase/migrations/20260627120000_child_domain_schema.sql#L132-L156) — session columns + RLS
- [`supabase/seed.sql:44-66`](https://github.com/upway/numcio/blob/f79da8a61d032d98d08709d7338f7fd0e1202522/supabase/seed.sql#L44-L66) — Warm-up / Practice / Challenge
- [`src/components/practice/StreakReward.tsx`](https://github.com/upway/numcio/blob/f79da8a61d032d98d08709d7338f7fd0e1202522/src/components/practice/StreakReward.tsx) — star / 3-in-a-row metaphor
- [`src/components/practice/RocketTimer.tsx`](https://github.com/upway/numcio/blob/f79da8a61d032d98d08709d7338f7fd0e1202522/src/components/practice/RocketTimer.tsx) — spatial rocket journey

## Architecture Insights

- Persistence supports history listing; S-10 consumed last-N trips; S-11 score-based aggregates need a wider query than limit-5 for true bests — **no per-answer table**, but **one session column** (`wrong_count`) for good/bad.
- Streak in the product is a **micro-reward trigger**, not a persisted high score — do not invent max consecutive without redesign + columns.
- Auth gating is path-specific; guests stay out of progress and session writes.
- Visual language is cosmic glass + trips/rockets; summary still shows Time, but progress deliberately omits duration — keep that contract.
- Prefer keep Astro SSR for badge strip if static; island only if motion requires it.

## Historical Context (from prior changes)

- `context/changes/child-progress/research.md` — trip language; avoid accuracy % / charts; streak not persisted
- `context/changes/child-progress/plan.md` — `PROGRESS_HISTORY_LIMIT = 5`; card fields; dual gate; out-of-scope list
- `context/changes/child-progress/reviews/impl-review.md` — approved S-10 surface
- `context/changes/child-domain-schema/plan.md` — intentional omission of per-answer / streak storage
- `context/archive/2026-06-28-addition-practice-session/` — mid-session streak; F6 client score trust
- `context/changes/higher-addition-levels/plan.md` — Warm-up/Practice/Challenge; ban Level 1–3
- `context/changes/guest-practice-session/plan.md` — guests never write sessions
- `context/foundation/roadmap.md` — S-11 unknowns/risk; Parked parent/full-history/leaderboards
- `context/foundation/prd.md` — FR-008, Non-Goals, Access Control, ages 7–9
- `context/foundation/shape-notes.md` — progress/feedback guardrails precursor

## Related Research

- `context/changes/child-progress/research.md` — S-10 baseline
- `context/changes/testing-practice-session-domain/research.md` — scoring / streak / persist contracts
- `context/changes/testing-bootstrap-auth-critical-path/research.md` — RLS ownership of sessions

## Open Questions

1. **Best-trip window:** all-time max vs last N (e.g. 20) — all-time simpler; last-N avoids ancient Warm-up dominating after harder play.
2. **Trend sensitivity:** +1 problem enough, or threshold (e.g. +2) to reduce noise?
3. **Mixed tiers in last 5:** same-tier-only trend (recommended) vs softer “most problems in last 5” non-tier cue?
4. **Aggregate query shape:** dedicated helpers (`bestTrip`, `bestByTier`, `sameTierTrend`) vs one wider fetch — prefer pure mappers + tests either way.
5. **Good/bad copy lock:** “good” + “misses” vs “good” + “oops” — pick one pair in plan; avoid “wrong” / “bad answers” if it feels punitive for 7–9.
6. **Where to show good/bad:** trip cards only vs cards + one badge (e.g. “Mostly good answers!” when misses low) — recommend cards first.
7. **Praise thresholds:** exact rule for “mostly good” (e.g. misses = 0, or good ≥ 2× misses) — lock in plan; keep pure mapper + tests.
8. **Praise placement:** under greeting only (recommended) vs also echo on session summary after finish.
9. **Guest complete path:** guests still ephemeral — tally wrongs in-session for summary only? (optional; progress still child-only.)
10. **PracticeSession “Score/Streak” labels** — rename in a later polish slice to match trip language?

## Follow-up Research 2026-08-04T19:36:00+02:00

**Ask:** Add to the research / plan: show info about **good and bad responses**.

**Decision for `/10x-plan`:** In scope for S-11 — not deferred.

| Plan item | Detail |
|---|---|
| **Product** | On progress (and optionally session summary), show how many answers were **good** (correct) vs **misses** (incorrect) in kid language — counts, not percentages. |
| **Schema** | Add `wrong_count` (recommended) to `practice_sessions`; good responses = existing `score`. Nullable or default for old rows. |
| **Runtime** | Increment wrong tally on incorrect `applyAnswer` / submit; include in `persistSession` + `POST /api/practice/complete`. |
| **DTO / list** | Extend `ProgressSessionDTO` + `listChildSessions` select; trip cards render good/bad when present. |
| **Copy** | Prefer “good” / “misses” (or “oops”); ban “accuracy”, %, “wrong answers”, grade-like “X of Y”. |
| **Still out** | Charts, best streak persist (unless plan expands), parent/leaderboard surfaces. |

This supersedes the earlier “defer accuracy / no migration for v1” recommendation for the **good/bad counts** path only; best streak remains deferred.

## Follow-up Research 2026-08-04T19:57:00+02:00

**Ask:** On performance stats, should the kid also hear encouragement like “hey, you’re doing very good?” or “You’re working hard. Keep practicing!”?

**Gap today:** Progress has no praise. Mid-session only has streak “Great job!” (`StreakReward.tsx`). Session summary is “Session complete!” + score — no coach line.

**Decision for `/10x-plan`:** In scope for S-11 — one stats-driven praise line on `/progress` (under greeting), not a separate coaching system.

| Plan item | Detail |
|---|---|
| **Product** | Show **one** kid praise / effort sentence derived from performance stats (trend, good/bad, or “showed up”). |
| **Copy seeds** | Strong: “You’re doing great!” · Effort: “You’re working hard. Keep practicing!” · Up: “You’re getting better — keep flying!” |
| **Rules** | Priority: up-trend → mostly-good → effort fallback. Never shame on high misses — use effort line. Empty state: no praise. |
| **Surface** | Progress page primary; optional mirror on session summary in same slice or follow-up (open Q). |
| **Impl** | Pure function `pickProgressPraise(...)` + unit tests; Astro renders string — no new island required. |
| **Still out** | Parent tone, grades, “you need to improve”, multi-line pep talks, randomized spam. |
