---
project: numcio
context_type: greenfield
created: 2026-05-27
updated: 2026-05-27
checkpoint:
  current_phase: 8
  phases_completed: [1, 2, 3, 4, 5, 6, 7]
  frs_drafted: 8
  gray_areas_resolved:
    - topic: access model
      decision: simple login (username + PIN or picture password); server-backed; no email
    - topic: role separation
      decision: flat user model for MVP — child player only
    - topic: pain category
      decision: missing capability, decision paralysis, coordination overhead
    - topic: primary persona scope
      decision: child is primary user; opens app and learns independently
    - topic: insight
      decision: age-specific gamification for 7–9 year olds; generic math apps don't fit
  frs_drafted: 0
  quality_check_status: accepted
product_type: web-app
target_scale:
  users: medium
timeline_budget:
  mvp_weeks: 3
  hard_deadline: null
  after_hours_only: true
---

## Vision & Problem Statement

Children in grades 1–3 (ages 7–9) lose motivation when practicing addition, subtraction, and multiplication through worksheets or generic digital drills. Sessions end early, practice doesn't compound, and parents struggle to keep kids engaged — while also facing decision paralysis choosing among math apps that weren't built for this age group.

numcio targets this gap with gamification designed specifically for 7–9 year olds: progress feedback, reward loops, and child-friendly flows that let kids practice core math skills without adult supervision at every step.

## User & Persona

**Primary persona — the learner (child, 7–9)**

A child in grades 1–3 who needs to build fluency in addition, subtraction, and multiplication. They reach for numcio when practice feels like play — short sessions (5–10 minutes), visual feedback (e.g. a rocket toward a target instead of a clock), and small wins that encourage them to come back the next day. They use the app independently in a browser; no email-based account is required.

Parents are a secondary stakeholder for success measurement (educational value perception, retention metrics) but are not the MVP actor in the primary user flow.

## Access Control

- **Model:** Simple login — username plus PIN or picture password. Server-backed account; no email address required.
- **Roles:** Flat — every authenticated user is a child player. No parent or admin role in the MVP.
- **Rationale:** A 7–9 year old can sign in independently without parent email verification; smallest access model that still supports cross-session progress and success history.

## Success Criteria

### Primary

The scoped MVP flow works end-to-end:

1. Child opens numcio in the browser.
2. Logs in with username + PIN as picture password (no email).
3. Picks a single pre-made addition practice set (e.g. addition up to 10).
4. Completes a timed exercise with rocket-style visual timer (not a clock).
5. Receives feedback including at least one micro-reward (e.g. animation at 3 correct in a row).
6. Sees a last-session summary (score, time) before leaving.

Deferred past MVP: subtraction/multiplication, challenge system, avatar progression, 5/10 reward tiers, full success history.

Retention targets from product notes (inform success measurement, not MVP gate):

- Next-day return: 35–50% = very good
- Week return: 15–25% = good sign
- Average session: 5–10 minutes
- Mission completion rate: ~70% ideal
- Parents perceive educational value

### Secondary

- Child can pick a static avatar at signup (no progression/unlock in MVP).

### Guardrails

- No social sharing or multi-user features.
- No leaderboards or rankings.
- No email collection from children; minimal PII.

## Functional Requirements

### Authentication & profile

- FR-001: Child can create an account with username and PIN without providing an email. Priority: must-have
  > Socrates: No counter-argument; FR stands as written.
- FR-002: Child can pick a static avatar at signup. Priority: must-have
  > Socrates: No counter-argument; FR stands as written.
- FR-003: Child can log in and return to their profile across sessions. Priority: must-have
  > Socrates: No counter-argument; FR stands as written.

### Practice & exercises

- FR-004: Child can select a pre-made addition practice set (e.g. addition up to 10). Priority: must-have
  > Socrates: No counter-argument; FR stands as written.
- FR-005: Child can answer addition problems in a timed exercise session. Priority: must-have
  > Socrates: No counter-argument; FR stands as written.
- FR-006: Child sees a rocket-style visual timer (not a clock) during exercises. Priority: must-have
  > Socrates: No counter-argument; FR stands as written.

### Feedback & progress

- FR-007: Child receives a reward animation after 3 correct answers in a row. Priority: must-have
  > Socrates: No counter-argument; FR stands as written.
- FR-008: Child can view a last-session summary showing score and time. Priority: must-have
  > Socrates: No counter-argument; FR stands as written.

## User Stories

### US-01: Child completes an addition practice session

- **Given** a logged-in child with a static avatar
- **When** they select the addition-up-to-10 practice set and finish the timed exercise
- **Then** they see score, session time, and any micro-reward earned (e.g. 3-in-a-row animation)

#### Acceptance Criteria

- Rocket-style timer visible during exercise, not a numeric clock
- Last-session summary shows score and duration
- Account creation and login never require email

## Business Logic

During timed math practice, numcio decides when to deliver positive feedback based on the child's correct-answer streaks — not merely recording answers.

The app consumes each answer the child submits during a timed addition exercise and tracks consecutive correct responses. When the streak reaches a defined threshold (MVP: 3 correct in a row), the app triggers micro-reward feedback (animation). The child encounters this mid-session, reinforcing continued practice without requiring a parent to prompt them.

Streak-based rewards are the core domain decision that distinguishes numcio from a generic drill app or spreadsheet of problems.

## Non-Functional Requirements

- Sessions are designed to feel completable in 5–10 minutes of user-perceived effort.
- Child accounts collect minimal PII; no email is collected from children.
- The product runs in modern desktop and tablet browsers with touch-friendly targets for ages 7–9.
- Per-answer feedback is perceived within approximately 1 second of submission.
- UI uses large text and high contrast readable by children aged 7–9.

## Non-Goals

- **Social sharing / multi-user features** — MVP is single-player practice; no friend lists, sharing, or collaboration.
- **Leaderboards and rankings** — avoids competitive pressure inappropriate for ages 7–9 and simplifies MVP.
- **Native mobile apps** — browser-only delivery for v1; no iOS/Android app store release.
- **Challenge / competition system** — pre-made practice sets only; no peer challenges or tournaments in v1.
- **Parent dashboard or admin panel** — flat child-only roles; no parent login or progress UI in v1.
- **AI-generated problems or tutoring** — curated pre-made sets only; no LLM dependency.
- **Subtraction and multiplication** — scoped out of v1; addition-only proves the core loop first (from Phase 3 scope-down).
- **Avatar unlock progression** — static avatar pick only; no leveling cosmetics in v1 (from Phase 3 scope-down).

## Quality cross-check

All elements present at closing gate (2026-05-27). No gaps recorded.
