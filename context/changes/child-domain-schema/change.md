---
change_id: child-domain-schema
title: Child domain schema
status: impl_reviewed
created: 2026-06-27
updated: 2026-06-28
archived_at: null
---

## Notes

Land Supabase migrations for the minimal child domain data layer (not a complete data layer):

- **Child profiles** — username, picture-password hash, static avatar (supports FR-001; consumed by S-01)
- **Picture-password catalog** — fruit/animal/food image options (consumed by S-01 signup UI)
- **Practice set seed** — addition-up-to-10 with problems (supports FR-004; consumed by S-02)
- **Session results** — score, duration, completed_at history (supports FR-008; consumed by S-02)

**Unlocks:** S-01 (child picture-password account), S-02 (addition practice session)

**Baseline:** Supabase client wired (`src/lib/supabase.ts`); no migrations, domain schema, or seed data yet. RLS required on all new tables.

**Plan:** `context/changes/child-domain-schema/plan.md`
