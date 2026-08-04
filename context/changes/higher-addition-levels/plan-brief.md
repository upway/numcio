# Higher Addition Levels — Plan Brief

> Full plan: `context/changes/higher-addition-levels/plan.md`
> Research: none (planned from roadmap S-07 + codebase)

## What & Why

Kids need more than one addition band. This change adds three always-available tiers — Warm-up (operands ≤ 10), Practice (≤ 20), Challenge (≤ 100) — so a child or guest can pick a difficulty that matches how they feel, then run the same timed session loop.

## Starting Point

One seeded set (`addition-up-to-10`), SSR filtered by `PRACTICE_SET_SLUG`, flat problem list into the session hook. Schema already supports multiple sets; guests already have anon read on the full catalog.

## Desired End State

Picker shows **Warm-up / Practice / Challenge**, each with subtitle **Numbers up to {10|20|100}**. Start runs the existing 120s rocket + streak + summary on that set’s curated problems only. No unlock gate.

## Key Decisions Made

| Decision | Choice | Why (1 sentence) | Source |
| -------- | ------ | ---------------- | ------ |
| Bound rule | Max operand ≤ N | Clear ladder and matches `max_operand` column | Plan |
| Pool size | Curated ~25–40 per set | Same pattern as today’s seed; avoids thousands of Level-3 rows | Plan |
| Duration | Shared global 120s | S-08 already shortened; no per-set plumbing | Plan |
| Labels | Warm-up · Practice · Challenge | Kid-facing motivational bands, not “Level 1–3” | Plan |
| Number hint | Title + “Numbers up to N” subtitle | Mood + clarity without a new DB column | Plan |
| Warm-up pool | Keep most pairs; light refill | Align with operand≤10 without shocking the easy entry | Plan |
| Testing | Seed smoke + E2E start Practice | Guards multi-set load and middle-tier start | Plan |
| Availability | All three always on (child + guest) | Roadmap S-07; unlock deferred | Roadmap |

## Scope

**In scope:** Seed three sets; multi-set SSR + session start; picker title/subtitle; fixtures/E2E.

**Out of scope:** Unlock gating; per-level duration; AI generation; schema migrations; sum≤N rule; Level 1–3 jargon.

## Architecture / Approach

Seed titles + `max_operand` → SSR loads all sets/problems → picker shows title + derived subtitle → `startSession(problemsForSet)` filters by `practice_set_id` → unchanged timer/reward/complete path.

## Phases at a Glance

| Phase | What it delivers | Key risk |
| ----- | ---------------- | -------- |
| 1. Seed the three tiers | Warm-up / Practice / Challenge + curated pairs | Weak curation or title not upserted on reseed |
| 2. Multi-set catalog & start | Correct pool per Start / Play again | Render race if `startSession` still closes over flat prop |
| 3. Picker UX | Title + Numbers up to N | Subtitle clutter on small screens |
| 4. Fixtures & E2E | Three-tier assert; start Practice | Stale “Addition up to 10” helpers |

**Prerequisites:** S-02 done; local Supabase seed refresh for new rows.
**Estimated effort:** ~2–3 sessions across 4 phases.

## Open Risks & Assumptions

- Seed `on conflict do nothing` must become title upsert or Warm-up stays “Addition up to 10” on old DBs.
- Progress history will show new titles (Warm-up) for set `…0001` after upsert — acceptable rename.
- Operand ≤ 100 Challenge pairs are hand-curated; quality depends on Phase 1 review.

## Success Criteria (Summary)

- Child and guest can pick Warm-up, Practice, or Challenge and finish the timed loop on that set
- Subtitles show Numbers up to 10 / 20 / 100
- E2E asserts three tiers and starts Practice
