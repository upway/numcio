# Child Progress Check — Plan Brief

> Full plan: `context/changes/child-progress/plan.md`
> Research: `context/changes/child-progress/research.md`

## What & Why

Logged-in children need a place to check saved practice results in a form a 7–9 year old understands — visual trips, not adult charts. Guests stay ephemeral. This is roadmap S-10: the first **read** consumer of `practice_sessions`, child-facing only.

## Starting Point

Sessions are already written on complete (RLS SELECT-own + recent-first index). The app has no list API or progress UI; Topbar is Practice / Sign out for children; SessionSummary is score + time with a guest signup CTA only.

## Desired End State

A child opens `/progress` (Topbar or post-summary), sees their avatar greeting, and either an empty → Practice CTA or up to five trip cards (score + set title). Guests are redirected and never see Progress in the nav.

## Key Decisions Made

| Decision | Choice | Why (1 sentence) | Source |
| -------- | ------ | ---------------- | ------ |
| Presentation | Avatar + last N trip cards | Reuses mid-session rocket/star language; avoids charts | Research |
| History depth | Last 5 | Kid-readable “last few wins” without a ledger | Plan |
| Entry | Topbar + SessionSummary CTA | Durable nav + discovery after a win | Plan |
| Card content | Score + set title, no duration | Trip identity without clock-first UI or mixed duration lengths | Plan |
| Empty state | Friendly copy + Practice CTA | Clear next action; no fake wins | Plan |
| Auth gate | Middleware + page redirect | Defense in depth for the first protected page | Plan |
| Testing | Unit + one Playwright smoke | Locks list contract + guest/logged-in auth surface | Plan |
| Rendering | Astro SSR (no island v1) | Static list; no client state required | Plan |

## Scope

**In scope:** `/progress` SSR page, list helper + DTO, Topbar Progress, child summary CTA, dual auth gate, unit tests, e2e empty/redirect smoke.

**Out of scope:** Parent dashboard, full history, charts, duration on cards, streak persistence, schema/RLS changes, seeding sessions for e2e, RocketTimer/StreakReward as live widgets.

## Architecture / Approach

`listChildSessions` in `src/lib/practice/` loads last 5 own rows with set titles → `progress.astro` SSR (mirror practice shell) → trip cards or empty. Middleware + page gate `/progress`. Topbar and SessionSummary only expose Progress when `mode === "child"` / logged in.

## Phases at a Glance

| Phase | What it delivers | Key risk |
| ----- | ---------------- | -------- |
| 1. Progress list contract | DTO + helper + unit tests (limit 5, titles) | Embed vs sequential title join typing |
| 2. Auth gate + page + Topbar | Dual redirect, `/progress` UI, nav link | First protected-page pattern; kid UX tone |
| 3. Summary CTA + e2e | “See my progress” + guest/empty smoke | Smoke stays empty-path only (no session seed) |

**Prerequisites:** S-02 done (`practice_sessions` write path exists); local Supabase for e2e seed.
**Estimated effort:** ~2–3 sessions across 3 phases.

## Open Risks & Assumptions

- Client-reported scores remain trusted (MVP); fine until parent/leaderboard surfaces.
- Empty e2e does not prove populated cards — manual check after one real session.
- Optional light `CLAUDE.md` sync when adding middleware path; not a full docs rewrite.

## Success Criteria (Summary)

- Child can open progress and understand recent wins without adult stats.
- Guests cannot access or see Progress entry points.
- Automated: unit list contract + Playwright guest redirect / logged-in empty+Topbar.
