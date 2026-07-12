---
change_id: testing-bootstrap-auth-critical-path
title: Bootstrap + auth critical path test rollout (Phase 1)
status: impl_reviewed
created: 2026-07-12
updated: 2026-07-12
archived_at: null
---

## Notes

Rollout Phase 1 of `context/foundation/test-plan.md`: "Bootstrap + auth critical path".

Risks covered: #1 (child signup/login on mobile), #3 (cross-user session ownership), #7 (picture-password brute-force/enumeration).

Test types planned: runner setup, unit, API integration.

Risk response intent:

- #1: Child can complete signup and login on a narrow viewport; invalid picture sequence returns the same generic error as wrong username.
- #3: Child A cannot POST session completion for child B; API rejects or RLS blocks cross-user insert.
- #7: Repeated failed logins do not leak whether username exists; no unbounded tries without throttle plan.
