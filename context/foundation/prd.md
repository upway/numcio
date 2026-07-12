---
project: numcio
version: 2
status: draft
created: 2026-05-27
updated: 2026-07-07
context_type: greenfield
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

A child in grades 1–3 who needs to build fluency in addition, subtraction, and multiplication. They reach for numcio when practice feels like play — short sessions (5–10 minutes), visual feedback (e.g. a rocket toward a target instead of a clock), and small wins that encourage them to come back the next day. They use the product independently in a browser; no email-based account is required.

### Secondary persona

Parents are a secondary stakeholder for success measurement (educational value perception, retention metrics) but are not the MVP actor in the primary user flow.

## Success Criteria

### Primary

The scoped MVP flow works end-to-end:

1. Child opens numcio in the browser.
2. Logs in with username + picture password — the same three image picks they chose at signup (e.g. a fruit, an animal, a food). Login is optional: a child can also start practicing immediately as a guest without creating an account (see US-02).
3. Picks a single pre-made addition practice set (e.g. addition up to 10).
4. Completes a timed exercise with rocket-style visual timer (not a clock).
5. Receives feedback including at least one micro-reward (e.g. animation at 3 correct in a row).
6. Sees a last-session summary (score, time) before leaving.

Deferred past MVP: subtraction/multiplication, challenge system, avatar progression, 5/10 reward tiers, full success history.

Retention targets (inform success measurement; not MVP ship gates):

- Next-day return: 35–50% = very good
- Week return: 15–25% = good sign
- Average session: 5–10 minutes
- Mission completion rate: ~70% ideal
- Parents perceive educational value

### Secondary

- Child can pick a static avatar at signup (no progression/unlock in MVP).
- Child can complete the core practice loop as a guest (no account) and is offered account creation afterward to save progress.

### Guardrails

- No social sharing or multi-user features.
- No leaderboards or rankings.
- No email collection from children; minimal PII.

## User Stories

### US-01: Child completes an addition practice session

- **Given** a logged-in child with a static avatar
- **When** they select the addition-up-to-10 practice set and finish the timed exercise
- **Then** they see score, session time, and any micro-reward earned (e.g. 3-in-a-row animation)

#### Acceptance Criteria

- Rocket-style timer visible during exercise, not a numeric clock
- Last-session summary shows score and duration
- Account creation and login never require email
- Picture password: child picks one image from each of three categories (fruit, animal, food); login repeats the same three picks in order

### US-02: Child practices as a guest without an account

- **Given** a child who opens numcio without logging in or signing up
- **When** they choose to practice as a guest, select the addition-up-to-10 practice set, and finish the timed exercise
- **Then** they see the same timed loop, micro-rewards, and last-session summary as a logged-in child, and are offered account creation to save their progress

#### Acceptance Criteria

- Guest can reach and complete a timed addition session without providing a username, picture password, or avatar
- Guest experience reuses the same rocket timer, 3-in-a-row reward, and last-session summary as the logged-in flow
- Guest session results are ephemeral (shown in-session, not persisted across sessions)
- After the summary, the guest is offered account creation; declining keeps them in guest mode

## Functional Requirements

### Authentication & profile

- FR-001: Child can create an account with username and picture password without providing an email. At signup the child picks one image from each of three fixed categories (fruit, animal, food); that ordered triple is their password. Priority: must-have
  > Socrates: No counter-argument; FR stands as written.
- FR-002: Child can pick a static avatar at signup. Priority: must-have
  > Socrates: No counter-argument; FR stands as written.
- FR-003: Child can log in with username and the same three-category picture password and return to their profile across sessions. Priority: must-have
  > Socrates: No counter-argument; FR stands as written.

### Practice & exercises

- FR-004: Child can select a pre-made addition practice set (e.g. addition up to 10). Priority: must-have
  > Socrates: No counter-argument; FR stands as written.
- FR-005: Child can answer addition problems in a timed exercise session. Priority: must-have
  > Socrates: No counter-argument; FR stands as written.
- FR-006: Child sees a rocket-style visual timer (not a clock) during exercises. Priority: must-have
  > Socrates: No counter-argument; FR stands as written.
- FR-009: Child can start and complete an addition practice session as a guest, without creating an account or logging in. Guest sessions reuse the timed exercise, rocket timer, streak reward, and last-session summary; guest results are ephemeral and not persisted across sessions. Priority: must-have
  > Socrates: No counter-argument; FR stands as written.

### Feedback & progress

- FR-007: Child receives a reward animation after 3 correct answers in a row. Priority: must-have
  > Socrates: No counter-argument; FR stands as written.
- FR-008: Child can view a last-session summary showing score and time. Priority: must-have
  > Socrates: No counter-argument; FR stands as written.
- FR-010: After a guest completes a session and views the summary, the child is offered account creation to save progress; declining keeps them in guest mode. Priority: should-have
  > Socrates: No counter-argument; FR stands as written.

## Non-Functional Requirements

- Sessions are designed to feel completable in 5–10 minutes of user-perceived effort.
- Child accounts collect minimal PII; no email is collected from children.
- The product runs in modern desktop and tablet browsers with touch-friendly targets for ages 7–9.
- Per-answer feedback is perceived within approximately 1 second of submission.
- UI uses large text and high contrast readable by children aged 7–9.

## Business Logic

During timed math practice, numcio decides when to deliver positive feedback based on the child's correct-answer streaks — not merely recording answers.

Each answer the child submits during a timed addition exercise updates a running count of consecutive correct responses. When the streak reaches a defined threshold (MVP: 3 correct in a row), positive micro-reward feedback is delivered (animation). The child encounters this mid-session, reinforcing continued practice without requiring a parent to prompt them.

Streak-based rewards are the core domain decision that distinguishes numcio from a generic drill app or spreadsheet of problems.

## Access Control

- **Model:** Simple login — username plus picture password. The password works like a short visual code: at signup the child picks one image from each of three fixed categories (fruit, animal, food). At login they repeat username + the same three picks in the same order. No numeric PIN keypad in MVP. Account is server-backed; no email address required. Login is not required to practice: a child can enter as a guest and complete the core practice loop anonymously (guest results are ephemeral, not persisted across sessions).
- **Roles:** Flat — two access levels: guest (anonymous, ephemeral practice) and child player (authenticated, progress persisted). No parent or admin role in the MVP.
- **Rationale:** A 7–9 year old can remember a few favorite images more easily than typed digits; no parent email verification; smallest access model that still supports cross-session progress and session summary.

## Non-Goals

- **Social sharing / multi-user features** — MVP is single-player practice; no friend lists, sharing, or collaboration.
- **Leaderboards and rankings** — avoids competitive pressure inappropriate for ages 7–9 and simplifies MVP.
- **Native mobile apps** — browser-only delivery for v1; no iOS/Android app store release.
- **Challenge / competition system** — pre-made practice sets only; no peer challenges or tournaments in v1.
- **Parent dashboard or admin panel** — flat child-only roles; no parent login or progress UI in v1.
- **AI-generated problems or tutoring** — curated pre-made sets only; no generated-problem or tutoring dependency.
- **Subtraction and multiplication** — scoped out of v1; addition-only proves the core loop first.
- **Avatar unlock progression** — static avatar pick only; no leveling cosmetics in v1.

## Open Questions

None at PRD generation. Shape session completed with `quality_check_status: accepted` (2026-05-27); all PRD sections populated from `shape-notes.md`.
