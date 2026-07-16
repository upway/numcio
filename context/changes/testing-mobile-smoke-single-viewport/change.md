---
change_id: testing-mobile-smoke-single-viewport
title: Mobile smoke (single viewport) for Phase 3 rollout
status: implementing
created: 2026-07-14
updated: 2026-07-16
archived_at: null
---

## Notes

Open a change folder for rollout Phase 3 of context/foundation/test-plan.md: "Mobile smoke (single viewport)".
Risks covered: #1 (child signup/login on phone/tablet), #2 (practice usable in browser — **session start on desktop and mobile is the top failure**). Test types planned: e2e smoke (desktop + mobile Chromium for Start; mobile for in-session).
Risk response intent:

- #1: Child can complete signup and login on a narrow viewport; invalid picture sequence returns the same generic error as wrong username.
- #2 (**primary**): Logged-in child sees seeded practice set, **Start** is enabled, and click enters the session on **desktop and mobile** (DB-backed catalog loaded — not blocked when Supabase is up).
- #2 (**secondary, mobile**): Child can submit answers, see rocket progress, and reach summary on mobile viewport.
  After creating the folder, follow the downstream continuation rule.
