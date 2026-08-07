---
project: numcio
version: 1
status: draft
created: 2026-06-27
updated: 2026-08-07
prd_version: 2
main_goal: speed
top_blocker: time
---

# Roadmap: numcio

> Derived from `context/foundation/prd.md` (v1) + auto-researched codebase baseline.
> Edit-in-place; archive when superseded.
> Slices below are listed in dependency order. The "At a glance" table is the index.

## Vision recap

Children in grades 1–3 lose motivation on worksheets and generic math drills. numcio closes that gap with age-specific gamification — progress feedback, reward loops, and child-friendly flows so kids can practice addition without an adult at every step. The product wedge — the one trait that, if removed, makes numcio indistinguishable from a generic drill app — is streak-based micro-rewards delivered mid-session based on consecutive correct answers, not merely recording scores at the end.

## North star

**S-02: Complete timed addition session with rewards and summary** — Delivers US-01 end-to-end and proves the core hypothesis: a 7–9 year old will finish a timed addition session because it feels like play, not homework.

> The north star here means the smallest end-to-end slice whose successful delivery would prove the core product hypothesis — placed as early as prerequisites allow because everything else only matters if this works.

## At a glance

| ID | Change ID | Outcome (user can …) | Prerequisites | PRD refs | Linear | Status |
|---|---|---|---|---|---|---|
| F-01 | child-domain-schema | (foundation) child profile, practice set seed, and session tables migrated in Supabase | — | FR-001, FR-004, FR-008 | — | ready |
| S-01 | child-picture-password-account | sign up with username and a three-image password (fruit + animal + food), pick a static avatar, and log in across sessions | F-01 | FR-001, FR-002, FR-003 | [NUM-5](https://linear.app/numcio/issue/NUM-5) | done |
| S-02 | addition-practice-session | select addition-up-to-10, finish a timed exercise with rocket timer, earn a 3-in-a-row reward, and see a last-session summary | S-01 | US-01, FR-004, FR-005, FR-006, FR-007, FR-008 | [NUM-6](https://linear.app/numcio/issue/NUM-6) | done |
| S-03 | guest-practice-session | start and finish a full timed addition session as a guest (no signup or login), then be offered account creation to save progress | F-01, S-02 | US-02, FR-009, FR-010, FR-004, FR-005, FR-006, FR-007, FR-008 | — | ready |
| S-04 | platform-game-animations | see a game-like rocket timer with start, flight, and landing phases during practice, powered by a shared animation library reused for streak rewards and future UI motion | S-02 | FR-006, FR-007 | — | proposed |
| S-05 | practice-session-stop | stop a timed practice session at any time via a **Stop** button and see the same last-session summary (score, elapsed time) as when the rocket timer expires | S-02 | US-01, FR-005, FR-008 | — | ready |
| S-06 | sentry-integration | (ops) see unhandled client and Worker errors in Sentry with release/environment context so production failures are actionable | — | — | — | proposed |
| S-07 | higher-addition-levels | pick among three always-available addition levels (up to 10 / 20 / 100) labeled Level 1–3, then run the same timed session loop on the chosen set | S-02 | FR-004, FR-005, US-01 | — | ready |
| S-08 | shorter-practice-session | finish a timed practice session in a shorter window than today's 5 minutes, with rocket timer and summary still matching the new duration | S-02 | US-01, FR-005, FR-006, FR-008 | — | ready |
| S-09 | practice-answer-focus | keep typing answers during a timed session without re-tapping the answer field after each digit, wrong-answer feedback, next problem, or streak reward | S-02 | US-01, FR-005 | — | ready |
| S-10 | child-progress | open a child-facing progress view that shows saved practice results in a form a 7–9 year old can understand (not adult charts); guests excluded | S-02 | FR-008 (extends deferred success history) | — | done |
| S-11 | child-performance-stats | see demanding kid-readable performance stats on progress (accuracy, best streak, level comparison, trend vs recent trips) so they can track how they’re improving — not a parent dashboard | S-10 | FR-008 (extends deferred success history) | — | done |

## Baseline

What's already in place in the codebase as of `2026-06-27` (auto-researched + user-confirmed).
Foundations below assume these are present and do NOT re-scaffold them.

- **Frontend:** present — Astro 6 SSR + React 19, Tailwind 4, file routing in `src/pages/`, shadcn/ui partial (`src/components/ui/button.tsx`)
- **Backend / API:** partial — Astro SSR + `src/middleware.ts`; auth POST routes only in `src/pages/api/auth/`
- **Data:** absent — Supabase client wired (`src/lib/supabase.ts`); no migrations, domain schema, or seed data
- **Auth:** partial — Supabase email/password + cookie sessions present (`src/lib/supabase.ts`, `src/middleware.ts`); username + picture-password child model from PRD not implemented
- **Deploy / infra:** partial — Cloudflare Workers config (`wrangler.jsonc`) + CI lint/build (`.github/workflows/ci.yml`); production auto-deploy not wired
- **Observability:** partial — Cloudflare Workers observability flag only; no app-level logging or error tracking

## Foundations

### F-01: Child domain schema

- **Outcome:** (foundation) Supabase migrations landed for child profiles (username, picture-password hash, avatar), a seeded addition-up-to-10 practice set, and session results storage — minimal tables only, not a complete data layer
- **Change ID:** child-domain-schema
- **PRD refs:** FR-001, FR-004, FR-008
- **Unlocks:** S-01, S-02
- **Prerequisites:** —
- **Parallel with:** —
- **Blockers:** —
- **Unknowns:** —
- **Risk:** Data baseline is absent; landing schema first lets S-01 and S-02 plan against real tables instead of inventing storage mid-slice — kept minimal so downstream slices still integrate through user-facing flows
- **Status:** ready

## Slices

### S-01: Child picture-password account

- **Outcome:** user can sign up with username and a three-image picture password (one pick each from fruit, animal, and food categories), pick a static avatar, and log in with the same image sequence across sessions
- **Change ID:** child-picture-password-account
- **PRD refs:** FR-001, FR-002, FR-003
- **Prerequisites:** F-01
- **Parallel with:** —
- **Blockers:** —
- **Unknowns:** —
- **Risk:** Baseline auth is email/password; this slice replaces the access model and wires signup/login UI against F-01 profile tables — sequenced before S-02 because US-01 step 2 requires child login
- **Status:** done
- **Linear:** [NUM-5](https://linear.app/numcio/issue/NUM-5)

### S-02: Addition practice session

- **Outcome:** user can select the addition-up-to-10 practice set, complete a timed exercise with a rocket-style visual timer, receive a reward animation after 3 correct answers in a row, and view a last-session summary showing score and time
- **Change ID:** addition-practice-session
- **PRD refs:** US-01, FR-004, FR-005, FR-006, FR-007, FR-008
- **Prerequisites:** S-01
- **Parallel with:** —
- **Blockers:** —
- **Unknowns:**
  - What duration and problem count define the timed exercise for addition-up-to-10? — Owner: user. Block: no.
- **Risk:** Highest integration risk — gamification UX (rocket timer, streak animation) on top of F-01 practice/session tables; placed after S-01 so the child account exists before the practice loop
- **Status:** done
- **Linear:** [NUM-6](https://linear.app/numcio/issue/NUM-6)

### S-03: Guest practice session

- **Outcome:** user can open numcio without signing up or logging in, choose to practice as a guest, complete the full addition-up-to-10 timed session (rocket timer, 3-in-a-row reward, last-session summary), and afterward be offered account creation to save progress
- **Change ID:** guest-practice-session
- **PRD refs:** US-02, FR-009, FR-010, FR-004, FR-005, FR-006, FR-007, FR-008
- **Prerequisites:** F-01, S-02
- **Parallel with:** S-04, S-05, S-06, S-07, S-08, S-09, S-10, S-11
- **Blockers:** —
- **Unknowns:** —
- **Risk:** Reuses the S-02 session loop without the login gate; the load-bearing work is entry routing and running/scoring a session with no `child_id` (ephemeral, not persisted) plus a post-summary signup prompt — placed after S-02 so the timed loop already exists to expose guest-first
- **Status:** ready

### S-04: Platform game animations

- **Outcome:** user sees a game-like rocket timer with distinct start, flight, and landing animations during practice — not a static icon sliding on a progress bar — and the platform adopts a shared animation library that can power streak rewards, session transitions, and other child-friendly motion elsewhere
- **Change ID:** platform-game-animations
- **PRD refs:** FR-006, FR-007
- **Prerequisites:** S-02
- **Parallel with:** S-03, S-05, S-06, S-07, S-08, S-09, S-10, S-11
- **Blockers:** —
- **Unknowns:**
  - Which animation library best fits Astro SSR + React islands, child-friendly game motion, and Cloudflare Workers bundle size? — Owner: team. Block: no.
  - Should rocket motion be sprite-based, vector (Lottie/Rive), or procedural (GSAP/Motion)? — Owner: team. Block: no.
- **Risk:** Current rocket timer and streak reward use minimal CSS transitions; upgrading to a dedicated motion library raises bundle weight and asset-pipeline work — sequenced after S-02 so the practice loop exists to animate against, and parallel with S-03 so guest flow is not blocked on polish
- **Status:** proposed

### S-05: Practice session stop

- **Outcome:** user can end a timed practice session at any point during the exercise by tapping **Stop** — not only when the rocket timer runs out — and see the same last-session summary (score and elapsed time) as a natural session end; child and guest modes both supported
- **Change ID:** practice-session-stop
- **PRD refs:** US-01, FR-005, FR-008
- **Prerequisites:** S-02
- **Parallel with:** S-03, S-04, S-06, S-07, S-08, S-09, S-10, S-11
- **Blockers:** —
- **Unknowns:** —
- **Risk:** Low — reuses existing `finishSession` persistence and summary transition; main work is a always-visible in-session control and touch-friendly placement on narrow viewports
- **Status:** ready

### S-06: Sentry integration

- **Outcome:** (ops) team can see unhandled client and Cloudflare Worker errors in Sentry, tagged with release and environment, so production failures are actionable without relying only on `wrangler tail`
- **Change ID:** sentry-integration
- **PRD refs:** —
- **Prerequisites:** —
- **Parallel with:** S-03, S-04, S-05, S-07, S-08, S-09, S-10, S-11
- **Blockers:** —
- **Unknowns:**
  - Which Sentry SDKs fit Astro SSR on Cloudflare Workers (browser + server/edge) without breaking the Workers bundle? — Owner: team. Block: no.
  - Should source maps and release tagging land in this slice or wait for production auto-deploy wiring? — Owner: team. Block: no.
- **Risk:** Baseline observability is Workers flags only; adding Sentry closes the app-level error-tracking gap — no product-slice dependency, so it can run in parallel with feature work
- **Status:** proposed

### S-07: Higher addition levels

- **Outcome:** user can open the practice picker and choose among three always-available addition levels — Level 1 (up to 10, existing), Level 2 (up to 20), Level 3 (up to 100) — then complete the same timed session (rocket timer, 3-in-a-row reward, last-session summary) on the chosen set; child and guest both see and can start every level (no earn-to-unlock gate)
- **Change ID:** higher-addition-levels
- **PRD refs:** FR-004, FR-005, US-01
- **Prerequisites:** S-02
- **Parallel with:** S-03, S-04, S-05, S-06, S-08, S-09, S-10, S-11
- **Blockers:** —
- **Unknowns:**
  - How many seeded problems per new set (up to 20 / up to 100)? — Owner: user. Block: no.
  - Should new levels share S-08's shorter duration, or keep a per-level override? — Owner: user. Block: no.
- **Risk:** Extends FR-004 beyond the single MVP set; load-bearing work is seeding two new practice sets plus picker UX that surfaces Level labels without changing the session loop — sequenced after S-02 so the timed loop already exists to point at new sets
- **Status:** ready

### S-08: Shorter practice session

- **Outcome:** user can start and finish a timed practice session in a shorter window than today's 5-minute rocket timer — same streak reward and last-session summary, with elapsed/remaining time and rocket progress scaled to the new duration; child and guest both get the shorter session
- **Change ID:** shorter-practice-session
- **PRD refs:** US-01, FR-005, FR-006, FR-008
- **Prerequisites:** S-02
- **Parallel with:** S-03, S-04, S-05, S-06, S-07, S-09, S-10, S-11
- **Blockers:** —
- **Unknowns:**
  - What is the new default session duration (recommend 2 minutes / 120s based on "sessions feel too long" feedback vs current 300s)? — Owner: user. Block: no.
  - Does the PRD's 5–10 minute session guidance get revised, or is the shorter cap an MVP experiment only? — Owner: user. Block: no.
- **Risk:** Low — mostly a shared duration constant and timer/summary clamp paths; risk is product fit (too short → kids never see a streak reward) rather than integration — sequenced after S-02 so the timed loop already exists to retune
- **Status:** ready

### S-09: Practice answer focus

- **Outcome:** user can keep typing answers during an active timed practice session without re-tapping or re-focusing the answer field — focus stays on the result input after each digit, after wrong-answer feedback, after advancing to the next problem, and after a streak reward; child and guest both get the same behavior
- **Change ID:** practice-answer-focus
- **PRD refs:** US-01, FR-005
- **Prerequisites:** S-02
- **Parallel with:** S-03, S-04, S-05, S-06, S-07, S-08, S-10, S-11
- **Blockers:** —
- **Unknowns:** —
- **Risk:** Low UX fix — today wrong-answer feedback disables the input and drops focus, forcing a re-tap between answers and slowing 7–9 year olds; sequenced after S-02 so the session loop exists to correct
- **Status:** ready

### S-10: Child progress

- **Outcome:** logged-in child can open a dedicated progress place and see their saved practice results in a form a 7–9 year old can understand — visual, concrete, not adult charts or dense history tables; guests have no progress view (results stay ephemeral)
- **Change ID:** child-progress
- **PRD refs:** FR-008 (extends deferred “full success history”); Access Control — authenticated progress persisted; Non-Goals — not a parent dashboard
- **Prerequisites:** S-02
- **Parallel with:** S-03, S-04, S-05, S-06, S-07, S-08, S-09
- **Blockers:** —
- **Unknowns:** — (resolved in plan/impl: avatar + last-5 trip cards; Topbar + summary CTA; `PROGRESS_HISTORY_LIMIT = 5`)
- **Risk:** PRD deferred full success history and parked parent dashboards; risk is shipping adult analytics by mistake or over-scoping aggregates — sequenced after S-02 so `practice_sessions` rows exist; research-first so presentation choices are evidence-based for the child persona
- **Status:** done

### S-11: Child performance stats

- **Outcome:** logged-in child can open progress and see more demanding performance stats in kid-readable form — how often they get answers right, their best streak, how levels compare, and whether recent trips are getting better — so they can track improvement beyond last-five trip cards; guests still excluded; not a parent dashboard or dense adult analytics
- **Change ID:** child-performance-stats
- **PRD refs:** FR-008 (extends deferred “full success history”); Access Control — authenticated progress persisted; Non-Goals — not a parent dashboard
- **Prerequisites:** S-10
- **Parallel with:** S-03, S-04, S-05, S-06, S-07, S-08, S-09
- **Blockers:** —
- **Unknowns:** — (resolved in research/plan/impl: `wrong_count` + good/misses on cards; Mission badges — best trip, Warm-up/Practice/Challenge bests, same-tier +1 up-trend; progress-only praise; best streak deferred)
- **Risk:** S-10 deliberately stays at last-N trip cards; this slice adds aggregates and comparisons that can drift into adult analytics or grade anxiety — sequenced after S-10 so the progress place and kid tone exist; research-first on metric vocabulary; still child-only (parent dashboard stays parked)
- **Status:** done

## Backlog Handoff

| Roadmap ID | Change ID | Suggested issue title | Linear | Ready for `/10x-plan` | Notes |
|---|---|---|---|---|---|
| F-01 | child-domain-schema | Supabase migrations: child profiles, practice set seed, session results | — | yes | Run `/10x-plan child-domain-schema` first |
| S-01 | child-picture-password-account | Child signup/login with username, three-image password, and static avatar | [NUM-5](https://linear.app/numcio/issue/NUM-5) | no | Blocked on F-01 completing |
| S-02 | addition-practice-session | Timed addition session with rocket timer, streak reward, and summary | [NUM-6](https://linear.app/numcio/issue/NUM-6) | no | Blocked on S-01 completing |
| S-03 | guest-practice-session | Guest (no-account) timed addition session with post-session signup prompt | — | yes | Prereqs F-01 + S-02 done; run `/10x-plan guest-practice-session` |
| S-04 | platform-game-animations | Game-like rocket timer (start/fly/land) + shared animation library for platform motion | — | no | Blocked on S-02 done; run `/10x-plan platform-game-animations` after guest slice or in parallel |
| S-05 | practice-session-stop | **Stop** button to end a timed practice session early with same summary as timer expiry | — | yes | Prereq S-02 done; run `/10x-new practice-session-stop` then `/10x-plan` |
| S-06 | sentry-integration | Sentry error tracking for client + Cloudflare Worker (release/environment tags) | — | yes | No product prereqs; run `/10x-new sentry-integration` then `/10x-plan` |
| S-07 | higher-addition-levels | Three always-available addition levels (up to 10 / 20 / 100) labeled Level 1–3 in the picker | — | yes | Prereq S-02 done; run `/10x-new higher-addition-levels` then `/10x-plan` |
| S-08 | shorter-practice-session | Shorten timed practice session below today's 5 minutes (rocket + summary scale with new duration) | — | yes | Prereq S-02 done; run `/10x-new shorter-practice-session` then `/10x-plan` |
| S-09 | practice-answer-focus | Keep focus on answer field while child types results during practice | — | yes | Prereq S-02 done; run `/10x-new practice-answer-focus` then `/10x-plan` |
| S-10 | child-progress | Child-facing progress view from saved practice_sessions (kid-readable, not parent stats) | — | — | Done (`impl_reviewed`); run `/10x-archive child-progress` to close the change folder |
| S-11 | child-performance-stats | Demanding kid-readable performance stats (good/misses, Mission badges, trend, praise) on progress | — | — | Done (`impl_reviewed`); run `/10x-archive child-performance-stats` to close the change folder |

## Open Roadmap Questions

None inherited from PRD (`## Open Questions` empty at v1). Per-slice unknowns above are non-blocking for planning.

## Parked

- **Subtraction and multiplication** — Why parked: PRD §Non-Goals; addition-only proves the core loop first — [NUM-7](https://linear.app/numcio/issue/NUM-7)
- **Challenge / competition system** — Why parked: PRD §Non-Goals — [NUM-8](https://linear.app/numcio/issue/NUM-8)
- **Avatar unlock progression** — Why parked: PRD §Non-Goals; static avatar only in MVP — [NUM-9](https://linear.app/numcio/issue/NUM-9)
- **Earn-to-unlock practice levels** — Why parked: S-07 ships all three addition levels always available; unlock gating deferred until after the ladder exists
- **Parent dashboard or admin panel** — Why parked: PRD §Non-Goals — [NUM-10](https://linear.app/numcio/issue/NUM-10). S-10 / S-11 are child-facing progress and performance stats only; neither unparks this.
- **Full adult-style success history / analytics** — Why parked: PRD deferred “full success history”; S-10 is minimal trip cards; S-11 adds kid-readable performance stats only — still not dense history, retention analytics, or parent reporting
- **Leaderboards and rankings** — Why parked: PRD §Non-Goals — [NUM-11](https://linear.app/numcio/issue/NUM-11)
- **Social sharing / multi-user features** — Why parked: PRD §Non-Goals — [NUM-12](https://linear.app/numcio/issue/NUM-12)
- **Native mobile apps** — Why parked: PRD §Non-Goals; browser-only v1 — [NUM-13](https://linear.app/numcio/issue/NUM-13)
- **AI-generated problems or tutoring** — Why parked: PRD §Non-Goals — [NUM-15](https://linear.app/numcio/issue/NUM-15)
- **Production auto-deploy wiring** — Why parked: local dev sufficient for MVP validation; deploy skeleton exists in baseline — [NUM-14](https://linear.app/numcio/issue/NUM-14)

## Done

- **S-02: user can select the addition-up-to-10 practice set, complete a timed exercise with a rocket-style visual timer, receive a reward animation after 3 correct answers in a row, and view a last-session summary showing score and time** — Archived 2026-06-28 → `context/archive/2026-06-28-addition-practice-session/`. Lesson: —.
- **S-01: user can sign up with username and a three-image picture password (one pick each from fruit, animal, and food categories), pick a static avatar, and log in with the same image sequence across sessions** — Archived 2026-06-28 → `context/archive/2026-06-28-child-picture-password-account/`. Lesson: —.
