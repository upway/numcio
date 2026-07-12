---
change_id: testing-practice-session-domain
title: Practice session domain test rollout (Phase 2)
status: implementing
created: 2026-07-12
updated: 2026-07-12
archived_at: null
---

## Notes

Rollout Phase 2 of `context/foundation/test-plan.md`: "Practice session domain".

Risks covered: #2 (timed practice on smartphone), #4 (streak reward and timer expiry scoring), #5 (guest session ephemeral + signup prompt).

Test types planned: unit, API integration.

Risk response intent:

- #2: Child can submit answers, see rocket progress, and reach summary on mobile viewport.
- #4: Exactly 3 consecutive correct answers trigger reward once; timer expiry persists score ≥ 0 and duration ≥ 1s.
- #5: Guest session leaves no DB row; signup prompt does not require prior persisted guest id.
