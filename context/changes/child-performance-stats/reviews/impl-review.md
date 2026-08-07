<!-- IMPL-REVIEW-REPORT -->
# Implementation Review: Child Performance Stats

- **Plan**: context/changes/child-performance-stats/plan.md
- **Scope**: Phases 1–3 of 3 (full plan)
- **Date**: 2026-08-07
- **Verdict**: APPROVED
- **Findings**: 0 critical 1 warning 2 observations

## Verdicts

| Dimension | Verdict |
|-----------|---------|
| Plan Adherence | PASS |
| Scope Discipline | PASS |
| Safety & Quality | PASS |
| Architecture | PASS |
| Pattern Consistency | WARNING |
| Success Criteria | PASS |

## Automated verification (re-run)

| Check | Result |
|-------|--------|
| `npm run test:unit` | PASS — 12 files, 99 tests |
| `npm run test:run` | PASS — 17 files, 119 tests |
| `npm run lint` | PASS — 0 errors (5 unrelated `no-console` warnings in `tests/e2e/global-setup.ts`) |
| `npm run build` | PASS |

## Findings

### F1 — Unused `listChildSessions` duplicates the progress query

- **Severity**: ⚠️ WARNING
- **Impact**: 🔎 MEDIUM — real tradeoff; pause to reason through it
- **Dimension**: Pattern Consistency
- **Location**: src/lib/practice/list-child-sessions.ts:47 / src/lib/practice/progress-stats.ts:168
- **Detail**: After Phase 3, `progress.astro` only calls `loadChildProgress`. `listChildSessions` has zero app callers but still runs a near-identical select (limit 5 vs 200). Twin loaders invite column/filter drift; `mapProgressSessions` and constants remain used and should stay.
- **Fix A ⭐ Recommended**: Delete the unused `listChildSessions` async export; keep `mapProgressSessions`, `PROGRESS_HISTORY_LIMIT`, and row types. Update tests that only exercised the dead loader if any.
  - Strength: Removes dead surface and the twin-query drift risk without changing runtime behavior.
  - Tradeoff: Slightly larger API-shape change if anything external expected the export (none in-repo).
  - Confidence: HIGH — grep shows only the definition site.
  - Blind spot: None significant in this repo.
- **Fix B**: Make `listChildSessions` a thin wrapper that calls `loadChildProgress` and returns `.sessions`.
  - Strength: Preserves the named helper if future callers want a limit-5 API.
  - Tradeoff: Keeps an unused public export unless something starts calling it.
  - Confidence: MEDIUM — only useful if you expect reuse soon.
  - Blind spot: Haven't checked docs/course materials outside `src/` for references.
- **Decision**: FIXED via Fix A

### F2 — Non-improved trend still returns a non-null `setTitle`

- **Severity**: 🔍 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: src/lib/practice/progress-stats.ts:115
- **Detail**: When same-tier previous exists but score did not improve by ≥1, `computeSameTierTrend` returns `{ improved: false, setTitle }`. Early exits use `setTitle: null`. UI gates with `improved && setTitle`, so current `/progress` is safe; a future caller keying only on `setTitle` could mis-render trend copy.
- **Fix**: On the non-improved path, return `{ improved: false, setTitle: null }` to match early exits (and tighten tests).
- **Decision**: FIXED

### F3 — Mixed snake_case / camelCase on mission-stats types

- **Severity**: 🔍 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Pattern Consistency
- **Location**: src/lib/practice/progress-stats.ts:32–46
- **Detail**: `BestTrip.practice_set_title` follows DTO snake_case while `SameTierTrend.setTitle` is camelCase. Sibling session DTOs in `types.ts` stay snake_case for session fields.
- **Fix**: Rename `SameTierTrend.setTitle` → `practice_set_title` (and update `progress.astro` + tests) for one convention on this surface.
- **Decision**: SKIPPED
