# Child Performance Stats Implementation Plan

## Overview

Extend the S-10 `/progress` page with kid-readable performance stats: persist `wrong_count` through the finish path so trip cards can show good vs misses, compute score-based Mission badges (best trip with set title, Warm-up/Practice/Challenge bests, same-tier up-only trend), and show one stats-driven praise line under the greeting. Guests stay excluded; no charts, accuracy %, streak records, or session-summary changes.

## Current State Analysis

S-10 shipped a dual-gated Astro SSR `/progress` page: avatar + “Hi, {username}!”, last-5 trip cards (`score` + set title as “problems solved”), empty state with Practice CTA. No aggregates, praise, or good/miss lines.

`practice_sessions` stores `score`, `duration_seconds`, `completed_at`, and FKs — no attempt/wrong tally. `applyAnswer` detects wrongs and resets streak but never increments a counter. `persistSession` → `POST /api/practice/complete` inserts only score + duration. Guests never call complete.

Research (`research.md`) and planning locked: `wrong_count` column; good = `score`; copy “good” / “misses”; cards-only for good/misses; all-time best trip labeled with set title; same-tier +1 up-trend (≥2 same-tier trips); praise priority up-trend → mostly-good → effort; progress-only this slice; best streak deferred.

### Key Discoveries:

- Finish chain for `wrong_count`: `scoring.ts` → `usePracticeSession` → `PracticeApp` persist body → `completeSessionSchema` + insert → `database.types.ts` (`src/pages/api/practice/complete.ts:7-65`, `src/lib/practice/scoring.ts:23-36`).
- Progress list is limit-5 only (`list-child-sessions.ts`); true bests need a wider fetch + pure mappers, keeping `PROGRESS_HISTORY_LIMIT = 5` for the card list.
- `ProgressSessionDTO` must stay distinct from `LastSessionDTO` (`src/types.ts:29-41`); extend progress DTO with optional `wrong_count`, do not force good/misses onto the complete-API response shape unless needed for insert echo.
- Tier labels in seed are Warm-up / Practice / Challenge — ban “Level 1–3” on progress (`supabase/seed.sql:44-66`).
- Historical rows cannot backfill wrongs; hide good/misses when `wrong_count` is null.

## Desired End State

A logged-in child with ≥1 saved session opens `/progress` and sees:

1. Avatar + greeting (unchanged)
2. **One** praise line under the greeting (up-trend / mostly-good / effort — never shame)
3. **One** Mission badges strip: best trip (score + set title), tier bests (Warm-up · Practice · Challenge or “Not flown yet”), and same-tier up-trend copy when it fires
4. “Your recent trips” — up to 5 cards; each shows problems solved; when `wrong_count` is present, also “**N** good · **M** misses”; newest card may show an up-only cue when trend fires

Empty state (0 sessions) unchanged — no praise strip, no badges. Guests still redirected. Session summary unchanged this slice.

### Verification:

1. Complete a child session with some wrongs → row has `wrong_count` → progress card shows good/misses.
2. Pre-migration / null `wrong_count` cards still show score only.
3. Multiple Warm-up trips with improving score → trend badge + “You’re getting better — keep flying!”
4. High misses → effort praise, never a grade-shame line.
5. Unit tests cover scoring tally, mappers, praise rules; lint/tests/build pass.

## What We're NOT Doing

- Accuracy %, grades, “X of Y right” as a grade, leaderboards, parent dashboard
- Persisting or displaying best streak / max consecutive correct
- Charts, dense history, infinite scroll, duration on trip cards
- Down-arrow / “worse” / red decline cues; “Level 1–3” labels on progress
- Session summary praise or good/misses (deferred)
- Guest wrong-count UI or guest progress persistence
- Per-answer history table
- Renaming mid-session “Score:” / “Streak:” chrome (later polish)
- Changing RLS policies (SELECT/INSERT own remains sufficient)
- Playwright seeded populated-stats flow (unit + manual for populated UI)

## Implementation Approach

Three phases: (1) schema + runtime tally + complete API so new sessions store `wrong_count`; (2) wider session load + pure stats/praise mappers with Vitest; (3) wire `/progress` Astro SSR UI (praise, Mission badges, card good/misses). Prefer Astro markup over a new React island. Keep list helper’s last-5 contract; add a stats fetch/mapper module rather than overloading `listChildSessions` beyond recognition.

## Critical Implementation Details

**Historical nulls:** `wrong_count` must be nullable (or omitted on old rows). Trip cards render good/misses only when the value is a number; praise “mostly good” requires `wrong_count` on the newest trip — otherwise fall through to effort (or up-trend if that fires).

**Same-tier trend gate:** Compare newest session’s score to the previous session with the **same** `practice_set_title` (or set id). Fire only when that previous same-tier trip exists and newest score ≥ previous + 1. Mixing tiers must not produce a trend.

**Client trust:** `wrong_count` is client-reported like `score` (archive F6). Zod: non-negative int; no server recompute of answers.

---

## Phase 1: Persist wrong answers

### Overview

Add `wrong_count` to `practice_sessions`, tally wrongs in scoring/session state, and persist through the child finish path. Guests may tally in memory for a consistent scoring state but still skip the complete API (no summary UI change).

### Changes Required:

#### 1. Migration

**File**: `supabase/migrations/YYYYMMDDHHmmss_practice_sessions_wrong_count.sql`

**Intent**: Store per-session miss counts so progress can show good vs misses without a per-answer table.

**Contract**: `ALTER TABLE practice_sessions ADD COLUMN wrong_count smallint NULL` (or equivalent) with `CHECK (wrong_count IS NULL OR wrong_count >= 0)`. Do not backfill. Keep existing RLS. Regenerate or hand-update `src/lib/database.types.ts` so Row/Insert include `wrong_count: number | null`.

#### 2. Scoring tally

**File**: `src/lib/practice/scoring.ts`

**Intent**: Increment a wrong counter on incorrect answers alongside the existing streak reset.

**Contract**: Extend `ScoringState` with `wrongCount: number` (default 0). On incorrect `applyAnswer`, return `wrongCount: state.wrongCount + 1`; on correct, leave `wrongCount` unchanged. Update `scoring.test.ts` accordingly.

#### 3. Session hook + PracticeApp persist

**Files**: `src/components/hooks/usePracticeSession.ts`, `src/components/practice/PracticeApp.tsx`

**Intent**: Expose session `wrongCount` and include it in the child complete request body (and pending-retry payload).

**Contract**: Hook resets `wrongCount` on `startSession`, updates from `applyAnswer`, returns `wrongCount`. `persistSession` / `pendingSaveRef` / `finishSession` pass `wrong_count` in JSON for child mode. Guest path may ignore for `LastSessionDTO` (unchanged shape). Do not change SessionSummary props.

#### 4. Complete API

**File**: `src/pages/api/practice/complete.ts` (+ `complete.test.ts`)

**Intent**: Accept and insert `wrong_count` for authenticated children.

**Contract**: Add `wrong_count: z.number().int().min(0)` to `completeSessionSchema`; include in insert. Reject missing/negative via zod (400). Extend integration fixtures/assertions.

### Success Criteria:

#### Automated Verification:

- Unit tests pass: `npm run test:unit`
- Full test run passes: `npm run test:run`
- Linting passes: `npm run lint`

#### Manual Verification:

- Local migration applies (`npx supabase db reset` or migrate) and a completed child session row shows a non-null `wrong_count` matching misses in that trip

**Implementation Note**: After automated verification passes, pause for manual confirmation that a real child session persisted `wrong_count` before Phase 2.

---

## Phase 2: Stats + praise mappers

### Overview

Load enough of the child’s session history to compute all-time and tier aggregates, and expose pure, unit-tested helpers for badges and praise. Keep the last-5 card list semantics.

### Changes Required:

#### 1. Progress DTO + list select

**Files**: `src/types.ts`, `src/lib/practice/list-child-sessions.ts` (+ test)

**Intent**: Carry optional `wrong_count` on trip cards’ read model.

**Contract**: Add `wrong_count: number | null` (or optional) to `ProgressSessionDTO` and `ProgressSessionRow`. Select `wrong_count` in the list query; mapper passes it through. Missing/null stays null.

#### 2. Stats load + aggregate helpers

**File**: `src/lib/practice/progress-stats.ts` (name may vary; under `src/lib/practice/`)

**Intent**: Centralize score-based Mission badge inputs and praise selection so Vitest locks product rules without Astro.

**Contract**:
- Input rows: at least `score`, `completed_at`, set title (or id+title), `wrong_count` — ordered newest-first or documented sort.
- **Best trip (all-time):** max `score`; expose score + set title (fallback `PROGRESS_SET_TITLE_FALLBACK`). Ties: prefer most recent.
- **Tier bests:** max score per Warm-up / Practice / Challenge title (match seed titles); missing tier → “Not flown yet” / null score for UI.
- **Same-tier trend:** if ≥2 sessions share the newest trip’s set title and newest score > immediately previous same-tier score by ≥1 → `{ improved: true, setTitle }` else not improved.
- **Praise** `pickProgressPraise(...)`: priority (1) up-trend → “You’re getting better — keep flying!” (2) newest trip has numeric `wrong_count` and (`misses === 0 && score >= 1` OR `score >= 2 * misses`) → “You’re doing great!” (3) else if ≥1 session → “You’re working hard. Keep practicing!” (4) zero sessions → `null` (empty state owns copy).
- Fetch strategy: one wider query for the child (all sessions or a high safe cap suitable for MVP volume) used for aggregates; reuse/limit mapper for the 5 cards — either same module or thin wrapper around existing list helper. On query failure, degrade like list helper (empty → empty state).

#### 3. Unit tests for stats + praise

**File**: `src/lib/practice/progress-stats.test.ts` (alongside helpers)

**Intent**: Lock windows, thresholds, and non-shaming fallbacks.

**Contract**: Cover at least: best trip picks max + title; tier gaps; trend requires same tier and +1; mixed-tier last-5 does not false-fire trend; praise priority order; high misses → effort not shame; null `wrong_count` skips mostly-good; empty → null praise.

### Success Criteria:

#### Automated Verification:

- Unit tests pass: `npm run test:unit`
- Full test run passes: `npm run test:run`
- Linting passes: `npm run lint`

#### Manual Verification:

- None for this phase (no UI wiring yet)

**Implementation Note**: After automated verification passes, proceed to Phase 3 (no UI manual gate for Phase 2).

---

## Phase 3: Progress UI

### Overview

Render praise, Mission badges, and good/misses on `/progress` without breaking S-10 empty state, dual gate, trip language, or guest exclusion.

### Changes Required:

#### 1. Wire stats into `progress.astro`

**File**: `src/pages/progress.astro`

**Intent**: Show the new performance composition when the child has trips; keep empty state as-is.

**Contract**:
- After loading sessions/stats: if `sessions.length === 0`, keep current empty UI (no praise, no badges).
- Else: under greeting, one praise `<p>` when `pickProgressPraise` returns a string.
- One Mission badges strip (same glass language as cards: e.g. `rounded-xl border-white/10 bg-white/5`) with: best trip (“Best trip: **N** problems solved” + set title), tier bests line, trend line only when improved (“Farther than last {title} trip!”).
- Trip cards: existing score line; if `wrong_count != null`, add “**{score}** good · **{wrong_count}** misses” (good = score). Optional subtle up cue on the **newest** card only when trend fires — never a down cue.
- No charts, no duration, no React island required.

#### 2. Copy / allow-list check

**File**: `progress.astro` (and any tiny copy helpers if extracted)

**Intent**: Stay inside research allow-list; avoid ban-list terms.

**Contract**: Use “good” / “misses”, Warm-up/Practice/Challenge, “problems solved”, “Not flown yet”, locked praise strings. Do not render “accuracy”, “%”, “Level 1/2/3”, “wrong answers”, “worse”, or grade language.

### Success Criteria:

#### Automated Verification:

- Unit tests pass: `npm run test:unit`
- Full test run passes: `npm run test:run`
- Linting passes: `npm run lint`
- Production build passes: `npm run build`

#### Manual Verification:

- Child with 0 sessions → empty state only (no praise/badges)
- Child completes a trip with misses → card shows good/misses; praise is great or effort as appropriate
- Two+ same-tier improving trips → trend badge + up praise
- Old row without `wrong_count` → score-only card; praise still works from score/trend
- Guest `/progress` → still redirect; no Progress link for guests
- Visual: one composition — greeting → praise → badges → trips; not a dense adult dashboard

**Implementation Note**: After automated verification passes, pause for manual confirmation of the above before marking the change implemented.

---

## Testing Strategy

### Unit Tests:

- `applyAnswer` wrongCount increment / correct leaves count / session reset
- `mapProgressSessions` passes `wrong_count` null vs number
- Best trip, tier bests, same-tier trend edge cases
- `pickProgressPraise` priority and non-shame on high misses

### Integration Tests:

- `POST /api/practice/complete` accepts `wrong_count`, persists it, rejects invalid values; existing auth/RLS cases still pass

### Manual Testing Steps:

1. `npx supabase db reset` (or apply migration) with local env
2. Sign in as child → empty progress → complete a session with intentional misses → confirm DB + card counts
3. Repeat same tier with higher score → confirm trend + praise
4. Spot-check ban-list language on the page

## Performance Considerations

MVP session volume per child is small; a single wider select of own sessions is acceptable. Keep the existing `(child_id, completed_at DESC)` index; no new indexes required for v1. Do not add client-side chart libraries.

## Migration Notes

- New nullable `wrong_count`; old rows remain valid with null → UI hides good/misses.
- No data backfill.
- Rollback: drop column + revert API/client fields (progress UI degrades to S-10 cards if column absent — prefer forward-only with nullable column).

## References

- Related research: `context/changes/child-performance-stats/research.md`
- Prior progress plan: `context/changes/child-progress/plan.md`
- List helper: `src/lib/practice/list-child-sessions.ts`
- Scoring: `src/lib/practice/scoring.ts`
- Complete API: `src/pages/api/practice/complete.ts`
- Progress page: `src/pages/progress.astro`
- Roadmap S-11: `context/foundation/roadmap.md`

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Persist wrong answers

#### Automated

- [x] 1.1 Unit tests pass: `npm run test:unit` — 2559090
- [x] 1.2 Full test run passes: `npm run test:run` — 2559090
- [x] 1.3 Linting passes: `npm run lint` — 2559090

#### Manual

- [x] 1.4 Local migration applies and a completed child session row shows non-null `wrong_count` matching misses — 2559090

### Phase 2: Stats + praise mappers

#### Automated

- [x] 2.1 Unit tests pass: `npm run test:unit` — f7ec12e
- [x] 2.2 Full test run passes: `npm run test:run` — f7ec12e
- [x] 2.3 Linting passes: `npm run lint` — f7ec12e

### Phase 3: Progress UI

#### Automated

- [x] 3.1 Unit tests pass: `npm run test:unit` — 1c63ec6
- [x] 3.2 Full test run passes: `npm run test:run` — 1c63ec6
- [x] 3.3 Linting passes: `npm run lint` — 1c63ec6
- [x] 3.4 Production build passes: `npm run build` — 1c63ec6

#### Manual

- [x] 3.5 Empty state: no praise/badges — 1c63ec6
- [x] 3.6 Trip with misses: good/misses on card; praise great or effort — 1c63ec6
- [x] 3.7 Same-tier improvement: trend badge + up praise — 1c63ec6
- [x] 3.8 Null `wrong_count`: score-only card; praise from score/trend — 1c63ec6
- [x] 3.9 Guest still redirected; no guest Progress link — 1c63ec6
- [x] 3.10 Visual composition: greeting → praise → badges → trips — 1c63ec6
