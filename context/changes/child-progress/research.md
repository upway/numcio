---
date: 2026-08-03T16:42:44+02:00
researcher: Cursor Agent
git_commit: d2777fbe031b675357b94ff09bf7cd5329d0c78a
branch: main
repository: numcio
topic: "Child-facing progress view from practice_sessions (S-10) — plan-ready research"
tags: [research, codebase, child-progress, practice_sessions, session-summary, rocket, streak, guest, auth]
status: complete
last_updated: 2026-08-03
last_updated_by: Cursor Agent
---

# Research: Child-facing progress view (S-10)

**Date**: 2026-08-03T16:42:44+02:00
**Researcher**: Cursor Agent
**Git Commit**: d2777fbe031b675357b94ff09bf7cd5329d0c78a
**Branch**: main
**Repository**: numcio

## Research Question

Plan-ready research for `/10x-plan child-progress` (roadmap S-10): how to add a place where a logged-in child can check saved practice results in a form a 7–9 year old can understand — not adult charts/stats. Cover data/API, kid-readable presentation, navigation/access (guest exclusion), and prior decisions.

## Summary

**Data + RLS are ready; the app layer is not.** `practice_sessions` already stores `score`, `duration_seconds`, `completed_at` (plus set/child FKs) with SELECT/INSERT-own policies and a `(child_id, completed_at DESC)` index. Guests never write rows. There is **no list/read API or progress page** — a prior SSR `lastSession` query was removed as unused. Streaks are mid-session only and never persisted.

**Presentation:** Mid-session already teaches **rocket journey** and **star / 3-in-a-row** metaphors; end-of-session `SessionSummary` is bare score + time (no rocket/stars). S-10 should reuse rocket + stars + avatar — not extend the summary into charts or dense tables. Recommended v1: avatar identity + last N “trips/wins” with score as “problems solved.”

**Access:** No `/dashboard`; post-auth home is `/practice`. Middleware only sets `locals.user` (no `PROTECTED_ROUTES`). Gate `/progress` at page (or middleware for that path only); show a Topbar link for logged-in children only. Guests excluded.

**Scope ceiling:** Child-facing only; not parent dashboard, not “full success history,” not retention analytics. Open product locks for plan: history depth N, and secondary CTA after summary.

## Detailed Findings

### Data & API (`practice_sessions`)

- **Schema** ([migration](https://github.com/upway/numcio/blob/d2777fbe031b675357b94ff09bf7cd5329d0c78a/supabase/migrations/20260627120000_child_domain_schema.sql#L132-L156)): `id`, `child_id` → `child_profiles` CASCADE, `practice_set_id` → `practice_sets`, `score` (≥0), `duration_seconds` (>0), `completed_at`. Index for recent-first listing.
- **RLS:** `authenticated` SELECT/INSERT where `child_id = auth.uid()`. No UPDATE/DELETE/anon → deny. **No RLS gap for listing own sessions.**
- **Write path only:** [`POST /api/practice/complete`](https://github.com/upway/numcio/blob/d2777fbe031b675357b94ff09bf7cd5329d0c78a/src/pages/api/practice/complete.ts) — 401 if no user; returns thin `{ score, duration_seconds, completed_at }` (`LastSessionDTO` in [`src/types.ts`](https://github.com/upway/numcio/blob/d2777fbe031b675357b94ff09bf7cd5329d0c78a/src/types.ts)).
- **Guest:** `shouldCallCompleteApi("guest") === false` ([`guest-session.ts`](https://github.com/upway/numcio/blob/d2777fbe031b675357b94ff09bf7cd5329d0c78a/src/lib/practice/guest-session.ts)); ephemeral local summary only.
- **Read path:** Missing in `src/`. Only `.from("practice_sessions")` usages are insert + tests. Archived addition-practice-session impl-review **F5**: SSR last-session removed until a picker UI needed it.
- **Not in DB:** streaks / per-answer history (explicit out-of-scope in child-domain-schema plan).
- **Gap for S-10:** SSR (preferred) or GET list: `order(completed_at desc)`, limit N, optional join `practice_sets` for title; extend DTO with `id` / set title. No schema/RLS change required for MVP list.

### Kid-readable presentation

- **Summary today** ([`SessionSummary.tsx`](https://github.com/upway/numcio/blob/d2777fbe031b675357b94ff09bf7cd5329d0c78a/src/components/practice/SessionSummary.tsx)): “Session complete!”, huge score + “problems solved”, “Time: …”, Play again; guest “Sign up to save progress.” **No rocket/stars/Lottie.**
- **Reusable metaphors:** [`RocketTimer`](https://github.com/upway/numcio/blob/d2777fbe031b675357b94ff09bf7cd5329d0c78a/src/components/practice/RocketTimer.tsx) (journey to planet, spatial not clock); [`StreakReward`](https://github.com/upway/numcio/blob/d2777fbe031b675357b94ff09bf7cd5329d0c78a/src/components/practice/StreakReward.tsx) (⭐ / “3 in a row!” + Lottie); avatar greeting on picker ([`PracticeApp.tsx`](https://github.com/upway/numcio/blob/d2777fbe031b675357b94ff09bf7cd5329d0c78a/src/components/practice/PracticeApp.tsx)); cosmic glass shell + `motion` / `DotLottiePlayer`.
- **Anti-patterns in-repo:** unused `--chart-*` tokens; no chart components; PRD/roadmap forbid adult charts, dense history, parent UI. Clock-as-primary conflicts with rocket-first timer (FR-006); summary’s “Time:” is a weak progress headline.
- **Presentation options (evidence-tied):**
  1. **Rocket trips** — last N sessions as journeys; score = stars/problems on that trip
  2. **Star collection** — pictorial recent wins (do not invent streak persistence)
  3. **Rocket height/fill** — spatial aggregate toward a kid-sized goal
  4. **Avatar + Hi home** — identity anchor + 1–3 concrete wins
- **Recommended v1:** (4)+(1) — avatar + last N trip/star cards; primary number = score / “problems solved”; optional Lottie polish; avoid charts, accuracy %, full ledger, clock-first UI.

### Navigation & access

- **No dashboard.** Auth redirects to `/practice` ([`signin.ts`](https://github.com/upway/numcio/blob/d2777fbe031b675357b94ff09bf7cd5329d0c78a/src/pages/api/auth/signin.ts), signup same). `CLAUDE.md` `PROTECTED_ROUTES` is **stale**; [`middleware.ts`](https://github.com/upway/numcio/blob/d2777fbe031b675357b94ff09bf7cd5329d0c78a/src/middleware.ts) only attaches `locals.user`.
- **Guest vs child:** `user ? "child" : "guest"` on practice page; Topbar branches Practice+Sign out vs guest links ([`Topbar.astro`](https://github.com/upway/numcio/blob/d2777fbe031b675357b94ff09bf7cd5329d0c78a/src/components/Topbar.astro)).
- **Recommended surface:** `/progress` Astro page — Layout + Topbar + cosmic panel; SSR-load sessions for `locals.user`; redirect if `!user`. Primary entry: Topbar **Progress** next to Practice (logged-in only). Optional secondary: SessionSummary child CTA “See my progress.” React island only if motion needs it.
- Keep `/practice` public for guests; do not show Progress to guests.

### Prior decisions (constraints)

- **FR-008** = last-session summary (score + duration) + auth persist — not cross-session history UI ([`prd.md`](https://github.com/upway/numcio/blob/d2777fbe031b675357b94ff09bf7cd5329d0c78a/context/foundation/prd.md)).
- **Deferred / parked:** full success history; parent dashboard; leaderboards; avatar unlock — S-10 does **not** unpark these ([`roadmap.md`](https://github.com/upway/numcio/blob/d2777fbe031b675357b94ff09bf7cd5329d0c78a/context/foundation/roadmap.md) S-10 + parked list).
- **Guest:** ephemeral; no progress view ([`guest-practice-session/plan.md`](https://github.com/upway/numcio/blob/d2777fbe031b675357b94ff09bf7cd5329d0c78a/context/changes/guest-practice-session/plan.md)).
- **Scores:** client-reported accepted for MVP (archive impl-review F6); revisit if parent/leaderboard ever land.
- **Duration display caveat:** shorter-practice-session may leave mixed historical `duration_seconds` (old ≤300, new ≤120) if UI shows time.
- **Roadmap unknowns this research closes:** presentation → rocket trips + avatar; entry → Topbar (+ optional post-summary). **Still to lock in plan:** history depth N (suggest 3–5), empty state (zero sessions), exact copy.

## Code References

- `supabase/migrations/20260627120000_child_domain_schema.sql:132-156` — table, index, RLS
- `src/pages/api/practice/complete.ts` — only write API; 401 guests
- `src/lib/practice/guest-session.ts` — guest skip persist
- `src/components/practice/SessionSummary.tsx` — summary metrics + guest signup CTA
- `src/components/practice/RocketTimer.tsx` / `StreakReward.tsx` — kid metaphors
- `src/components/Topbar.astro` — nav entry point
- `src/middleware.ts` — user attach only
- `src/pages/practice.astro` — shell pattern to mirror for `/progress`
- `src/types.ts` — `LastSessionDTO` / `PracticeSession`

## Architecture Insights

- Persistence is designed for history (index + SELECT own) but product shipped **write + in-session summary** first; S-10 is the first **read** consumer.
- Child chrome is Topbar + `/practice`; progress should stay in that thin nav, not invent a dashboard.
- Visual language is cosmic glass + rocket/stars mid-session; summary is the outlier — progress should align with mid-session metaphors, not with bare typography or shadcn chart tokens.
- Auth gating is **opt-in per surface** today; progress must hard-gate (page redirect and/or path-specific middleware) while leaving practice public.

## Historical Context (from prior changes)

- `context/changes/child-domain-schema/plan.md` — schema/index for last-session; no streak/per-answer storage
- `context/archive/2026-06-28-addition-practice-session/` — FR-008 persist + summary; F5 removed unused SSR lastSession; F6 client score trust
- `context/changes/guest-practice-session/plan.md` — guests never write sessions; signup CTA
- `context/changes/shorter-practice-session/plan.md` — mixed historical durations possible
- `context/archive/2026-06-28-child-picture-password-account` — `/dashboard` removed; `/practice` is auth home
- `context/foundation/roadmap.md` — S-10 outcome, unknowns, parked parent/full-history

## Related Research

- `context/changes/testing-practice-session-domain/research.md` — persistence / guest ephemeral / summary phase
- `context/changes/testing-bootstrap-auth-critical-path/research.md` — RLS ownership of `practice_sessions`

## Open Questions

1. **History depth N** — recommend 3–5 for “last few wins”; confirm in plan.
2. **Empty state** — first-time child with zero rows: CTA to `/practice` only?
3. **Set title** — join `practice_sets` for display, or omit until multiple sets matter?
4. **Post-summary CTA** — include “See my progress” in v1 or Topbar-only?
5. **Duration on progress cards** — show soft duration, hide (rocket-first), or omit given mixed historical lengths?
6. **Stale docs** — optionally fix `CLAUDE.md` / README `PROTECTED_ROUTES` / dashboard mentions when touching middleware for `/progress`.
