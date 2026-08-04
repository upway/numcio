# Higher Addition Levels Implementation Plan

## Overview

Extend the practice picker from a single `addition-up-to-10` set to three always-available addition tiers — **Warm-up** (operands ≤ 10), **Practice** (≤ 20), and **Challenge** (≤ 100) — each with a kid-facing title and a “Numbers up to N” subtitle. Child and guest both see and can start every tier. The timed session loop (120s rocket, streak reward, summary) stays unchanged and shared.

## Current State Analysis

Practice content is one seeded set (`slug: addition-up-to-10`, title `"Addition up to 10"`, `max_operand: 10`) with 25 curated pairs historically chosen for sum ≤ 10 (`supabase/seed.sql`). Schema already supports multiple `practice_sets` / `practice_problems`; anon SELECT policies already expose the full catalog to guests.

`src/pages/practice.astro` loads all set rows but keeps only the row matching `PRACTICE_SET_SLUG`, then loads problems for that set alone and passes a flat `problems` array into `PracticeApp`. `usePracticeSession(problems)` closes over that list for shuffle and reshuffle — so multi-set requires passing the chosen set’s pool into `startSession`.

Picker UI shows `set.title` + Start only. `PracticeSetDTO` omits `max_operand`; `PracticeProblemDTO` omits `practice_set_id`. Complete API accepts any UUID that passes FK — no slug gate. Session duration is the global `SESSION_DURATION_SECONDS = 120` (S-08).

Roadmap S-07 parked earn-to-unlock; this change ships all three tiers always available.

### Key Discoveries:

- Multi-set landmine (archived S-02 review): picker can start any set id while problems belong to one set — wrong operands with correct `practice_set_id`. Fix = load all problems tagged by set and filter on start.
- `max_operand` already on `practice_sets` — subtitle needs no migration; extend DTO + select.
- Seed `on conflict (slug) do nothing` will **not** rename the existing set title on reseed — Warm-up title update needs upsert (or require `db reset`).
- E2E helper hardcodes `"Addition up to 10"` (`tests/e2e/helpers/practice-start.ts`).

## Desired End State

On `/practice` (child or guest), the picker shows three tiers in ascending difficulty order:

| Order | Title | Subtitle | Slug | max_operand |
| ----- | ----- | -------- | ---- | ----------- |
| 1 | Warm-up | Numbers up to 10 | `addition-up-to-10` | 10 |
| 2 | Practice | Numbers up to 20 | `addition-up-to-20` | 20 |
| 3 | Challenge | Numbers up to 100 | `addition-up-to-100` | 100 |

Choosing Start on a tier runs the existing timed loop using only that set’s problems. Completing a session (child) stores that set’s id; progress history shows the set **title** (e.g. Warm-up). Bound rule: each problem’s `operand_a` and `operand_b` are in `[0, max_operand]` for that set. Warm-up keeps most of today’s pairs and adds a light refill into the operand≤10 space. Practice and Challenge are new curated pools (~25–40 pairs each). No unlock gate; one global 120s duration.

### Verification:

1. Picker shows Warm-up / Practice / Challenge, each with “Numbers up to {10|20|100}”.
2. Starting Practice (middle) shows addition problems with operands ≤ 20.
3. Guest and child both see all three tiers and can complete a session on any.
4. E2E asserts three tiers and can start the Practice tier.

## What We're NOT Doing

- Earn-to-unlock / progression gating (parked on roadmap)
- Per-level session duration overrides (share global 120s)
- Runtime / AI problem generation (PRD non-goal — curated seed only)
- Schema migrations (tables and columns already exist)
- Subtraction, multiplication, or new operations
- Changing streak threshold, rocket behavior, or summary UX
- “Level 1–3” jargon in the picker (superseded by Warm-up / Practice / Challenge)
- Sum ≤ N as the bound rule (product chose max operand ≤ N)
- Pre-insert existence check on complete API (FK remains enough)

## Implementation Approach

Four phases: (1) seed three tiers + light Warm-up refill with upsertable titles; (2) wire multi-set catalog load and session start so each Start uses the correct pool; (3) picker UX with title + derived subtitle; (4) fixtures, seed smoke, and E2E for three tiers starting Practice. Prefer intent-level changes that follow existing SSR → `PracticeApp` → hook patterns.

## Critical Implementation Details

### Seed title upsert

Existing `practice_sets` insert uses `on conflict (slug) do nothing`, so renaming `"Addition up to 10"` → `"Warm-up"` will not apply on databases that already have the row. Use `on conflict (slug) do update set title = excluded.title, max_operand = excluded.max_operand` (and keep stable ids/slugs) so local `supabase db reset` **and** reseed paths pick up the kid-facing titles.

### Session pool must be passed into start

`usePracticeSession` currently shuffles and reshuffles from the hook’s `problems` prop. Filtering in React state and calling parameterless `startSession()` races the next render. Change `startSession` to accept the chosen set’s problem list and use that list for initial shuffle and later reshuffles (ref or state owned by the hook).

## Phase 1: Seed the Three Tiers

### Overview

Land three practice sets and curated problem pools in `supabase/seed.sql`, including a light Warm-up refill under the max-operand rule.

### Changes Required:

#### 1. Practice sets seed

**File**: `supabase/seed.sql`

**Intent**: Replace the single “Addition up to 10” catalog entry with three kid-facing tiers that keep stable slugs/ids for Warm-up and add Practice / Challenge.

**Contract**:

- Keep id `a0000000-0000-4000-8000-000000000001`, slug `addition-up-to-10`, `max_operand = 10`, title **`Warm-up`** (upsert on slug).
- Insert id `a0000000-0000-4000-8000-000000000002`, slug `addition-up-to-20`, title **`Practice`**, `max_operand = 20`.
- Insert id `a0000000-0000-4000-8000-000000000003`, slug `addition-up-to-100`, title **`Challenge`**, `max_operand = 100`.
- Operation remains `addition` for all three.

#### 2. Warm-up problem refill

**File**: `supabase/seed.sql`

**Intent**: Keep the existing 25 Warm-up pairs; add a small number of additional pairs that use the operand ≤ 10 space (including some teens sums such as `7+8`, `9+6`) so Warm-up is not stuck on the old sum≤10 curation only. Stay within ~25–40 total for the set.

**Contract**: All Warm-up rows reference set `…0001`; every operand in `[0, 10]`; unique `(practice_set_id, operand_a, operand_b)`; `on conflict do nothing` for problem inserts.

#### 3. Practice and Challenge problem pools

**File**: `supabase/seed.sql`

**Intent**: Curate ~25–40 unique pairs for Practice (operands ≤ 20) and Challenge (operands ≤ 100), spanning easy and harder bands within each set so shuffle feels varied in a 120s session.

**Contract**: Practice FK → `…0002`; Challenge FK → `…0003`; operands within each set’s `max_operand`; no duplicate pairs per set. Prefer readable hand-picked lists over generated dumps.

### Success Criteria:

#### Automated Verification:

- After `npx supabase db reset` (or equivalent), three `practice_sets` rows exist with titles Warm-up / Practice / Challenge and max_operand 10 / 20 / 100
- Warm-up, Practice, and Challenge each have between 25 and 40 problems inclusive
- No problem violates its set’s max_operand bound (spot-check via SQL or seed review)

#### Manual Verification:

- Spot-read seed pairs: Warm-up still feels easy-entry; Practice clearly harder; Challenge uses larger operands without being a full enumeration dump

**Implementation Note**: After completing this phase and all automated verification passes, pause here for manual confirmation from the human that the manual testing was successful before proceeding to the next phase. Phase blocks use plain bullets — the corresponding `- [ ]` checkboxes for these items live in the `## Progress` section at the bottom of the plan.

---

## Phase 2: Multi-Set Catalog and Session Start

### Overview

Load all sets and problems on `/practice`, extend DTOs, and start each session with only the chosen set’s problem pool.

### Changes Required:

#### 1. DTOs

**File**: `src/types.ts`

**Intent**: Carry the fields the picker and start filter need without a DB migration.

**Contract**: Add `max_operand: number` to `PracticeSetDTO`. Add `practice_set_id: string` to `PracticeProblemDTO`.

#### 2. SSR catalog load

**File**: `src/pages/practice.astro`

**Intent**: Stop filtering to a single slug; expose the full addition ladder to child and guest.

**Contract**: Select `id, slug, title, max_operand` from `practice_sets`, order by `max_operand` ascending (or stable slug order matching Warm-up → Practice → Challenge). Select all `practice_problems` as `id, practice_set_id, operand_a, operand_b` (no single-set `.eq`). Pass full `practiceSets` and `problems` into `PracticeApp`. Remove runtime dependence on `PRACTICE_SET_SLUG` for catalog gating.

#### 3. Constants cleanup

**File**: `src/lib/practice/constants.ts`

**Intent**: Drop the single-set catalog gate now that SSR loads the full ladder.

**Contract**: Remove `PRACTICE_SET_SLUG` if nothing else imports it after Phase 2–4; otherwise leave unused only until call sites are updated in the same change. Keep `SESSION_DURATION_SECONDS` and `STREAK_REWARD_THRESHOLD` unchanged.

#### 4. Session hook pool

**File**: `src/components/hooks/usePracticeSession.ts`

**Intent**: Make start and reshuffle use the problems for the active set, not a stale flat catalog prop.

**Contract**: `startSession(problemsForSet: PracticeProblemDTO[])` (or equivalent) shuffles that list into the queue; exhaustion reshuffles from the same active pool. Hook may stop requiring a catalog-wide `problems` prop if PracticeApp only passes pools at start — follow the smallest change that removes the render-race.

#### 5. PracticeApp start wiring

**File**: `src/components/practice/PracticeApp.tsx`

**Intent**: On Start / Play again, filter (or look up) problems for `setId` and pass that pool into `startSession`. Disable Start per set when that set has zero problems. Fix guest empty-state so “catalog unavailable” means no sets **or** no problems at all, not “global flat list empty while sets exist.”

**Contract**: `startSet(setId)` only starts when `problemsForSet.length > 0`; persists `practice_set_id: setId` as today. Session UI `hasProblems` reflects the active pool, not the entire catalog.

### Success Criteria:

#### Automated Verification:

- Typecheck / lint: `npm run lint`
- Unit tests pass: `npm run test:unit`
- Integration tests pass: `npm run test:integration` (if env available)

#### Manual Verification:

- On `/practice` as guest and as child: starting Warm-up vs Challenge yields visibly different operand magnitudes
- Play again on the same tier reuses that tier’s pool
- Completing a child session on Practice shows that set’s title on `/progress` after refresh

**Implementation Note**: After completing this phase and all automated verification passes, pause here for manual confirmation from the human that the manual testing was successful before proceeding to the next phase.

---

## Phase 3: Picker UX (Title + Subtitle)

### Overview

Present the three tiers as a kid-facing choice: motivational title plus a short number-range subtitle.

### Changes Required:

#### 1. Picker row content

**File**: `src/components/practice/PracticeApp.tsx`

**Intent**: Replace title-only rows with title + subtitle derived from `max_operand`, without adding a DB subtitle column.

**Contract**: For each set show primary text `set.title` (Warm-up / Practice / Challenge) and secondary text `Numbers up to ${set.max_operand}`. Keep one Start button per row. Optional tiny helper (same file or `src/lib/practice/`) for the subtitle string — only if it keeps JSX readable. Heading copy can stay “Pick a practice set” or soften to “Pick your level” if it reads better with the new titles — either is fine if the three tiers remain obvious.

### Success Criteria:

#### Automated Verification:

- Lint passes: `npm run lint`

#### Manual Verification:

- Picker shows three rows with titles Warm-up, Practice, Challenge
- Each row shows the matching “Numbers up to 10/20/100” subtitle
- Layout readable on mobile width used by existing practice E2E viewport

**Implementation Note**: After completing this phase and all automated verification passes, pause here for manual confirmation from the human that the manual testing was successful before proceeding to the next phase.

---

## Phase 4: Fixtures, Seed Smoke, and E2E

### Overview

Update test fixtures and E2E so the three-tier picker and starting Practice are guarded.

### Changes Required:

#### 1. Fixtures and seed smoke

**Files**: `tests/fixtures/constants.ts`, `tests/setup/integration.ts`, `tests/scripts/seed-playwright-database.mjs` (as applicable)

**Intent**: Recognize all three seeded set ids so integration/Playwright setup fails loudly if seed drifts.

**Contract**: Export stable ids for Practice (`…0002`) and Challenge (`…0003`) alongside existing Warm-up `PRACTICE_SET_ID`. Catalog verify asserts all three sets exist (or at least Warm-up + Practice if Challenge is included in the same seed batch — prefer all three).

#### 2. E2E practice-start helper

**File**: `tests/e2e/helpers/practice-start.ts` (and callers if signatures change)

**Intent**: Assert the three-tier picker and start the middle tier (Practice), matching the agreed testing depth.

**Contract**: Visible texts include Warm-up, Practice, Challenge (and preferably the “Numbers up to …” subtitles). Start the **Practice** row (not the first Start only). Session answer field becomes visible after click. Update any hardcoded `"Addition up to 10"` expectations.

### Success Criteria:

#### Automated Verification:

- Unit tests pass: `npm run test:unit`
- Practice-start E2E passes: `npm run test:e2e:practice-start` (with usual seed/dev prerequisites)
- Lint passes: `npm run lint`

#### Manual Verification:

- Guest and child manual smoke: open picker → confirm three tiers → complete a short session on Challenge (stop or let timer run via existing controls)

**Implementation Note**: After completing this phase and all automated verification passes, pause here for manual confirmation from the human that the manual testing was successful before proceeding to the next phase.

---

## Testing Strategy

### Unit Tests:

- If a small `problemsForSet` / subtitle helper is extracted, cover filter-by-`practice_set_id` and subtitle formatting
- Existing scoring / session-duration tests remain unchanged (set-agnostic)

### Integration Tests:

- Catalog seed smoke asserts three practice set ids after reset
- Complete API still works with Warm-up set id; optional one call with Practice set id if cheap

### Manual Testing Steps:

1. `npx supabase db reset` → open `/practice` as guest → see Warm-up / Practice / Challenge with subtitles
2. Start Warm-up → confirm small operands → finish or stop → summary
3. Start Challenge → confirm larger operands → finish or stop
4. Sign in as child → start Practice → complete → `/progress` shows Practice as set title
5. Confirm all three Start buttons enabled when seed is healthy

## Performance Considerations

Three sets × ~40 problems is a tiny SSR payload; load all problems in one query. No pagination or caching required.

## Migration Notes

No SQL migration. Local/CI need seed refresh (`supabase db reset` or reseed) so titles and new sets exist. Existing `practice_sessions` rows that pointed at set `…0001` remain valid; displayed title becomes **Warm-up** after the set title upsert.

## References

- Roadmap S-07: `context/foundation/roadmap.md` (Higher addition levels)
- PRD FR-004 / FR-005 / non-goal curated sets: `context/foundation/prd.md`
- Prior single-set landmine: `context/archive/2026-06-28-addition-practice-session/reviews/impl-review.md`
- Duration shared with S-08: `context/changes/shorter-practice-session/plan.md`
- Schema: `supabase/migrations/20260627120000_child_domain_schema.sql`
- Guest anon SELECT: `supabase/migrations/20260708120000_guest_practice_anon_select.sql`

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Seed the Three Tiers

#### Automated

- [x] 1.1 After db reset, three practice_sets rows exist with titles Warm-up / Practice / Challenge and max_operand 10 / 20 / 100 — 41b35d8
- [x] 1.2 Warm-up, Practice, and Challenge each have between 25 and 40 problems inclusive — 41b35d8
- [x] 1.3 No problem violates its set’s max_operand bound — 41b35d8

#### Manual

- [x] 1.4 Spot-read seed pairs: Warm-up easy-entry; Practice harder; Challenge larger operands without full enumeration — 41b35d8

### Phase 2: Multi-Set Catalog and Session Start

#### Automated

- [x] 2.1 Lint passes: `npm run lint` — 5a1bd61
- [x] 2.2 Unit tests pass: `npm run test:unit` — 5a1bd61
- [x] 2.3 Integration tests pass: `npm run test:integration` (if env available) — 5a1bd61

#### Manual

- [x] 2.4 Guest and child: Warm-up vs Challenge show different operand magnitudes — 5a1bd61
- [x] 2.5 Play again reuses the same tier’s pool — 5a1bd61
- [x] 2.6 Child Practice session appears as Practice on `/progress` — 5a1bd61

### Phase 3: Picker UX (Title + Subtitle)

#### Automated

- [x] 3.1 Lint passes: `npm run lint` — e6d46a8

#### Manual

- [x] 3.2 Picker shows Warm-up, Practice, Challenge — e6d46a8
- [x] 3.3 Each row shows matching Numbers up to 10/20/100 subtitle — e6d46a8
- [x] 3.4 Layout readable on mobile practice viewport — e6d46a8

### Phase 4: Fixtures, Seed Smoke, and E2E

#### Automated

- [x] 4.1 Unit tests pass: `npm run test:unit` — b2642da
- [x] 4.2 Practice-start E2E passes: `npm run test:e2e:practice-start` — b2642da
- [x] 4.3 Lint passes: `npm run lint` — b2642da

#### Manual

- [x] 4.4 Guest and child smoke: three tiers visible; short Challenge session completes — b2642da
