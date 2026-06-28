# Child Picture-Password Account — Plan Brief

> Full plan: `context/changes/child-picture-password-account/plan.md`

## What & Why

numcio's MVP requires children (ages 7–9) to create and return to an account without email — using a username and a three-image "picture password" (one fruit, one animal, one food) plus a static avatar. This slice (S-01) replaces the starter email/password auth with that child-friendly model, wired to the F-01 database schema, so S-02 can build the addition practice session on top of a real logged-in child profile.

## Starting Point

F-01 landed `child_profiles`, `password_images`, `avatars`, and seed data in Supabase with RLS. The app still uses 10x Astro Starter email/password auth (`/auth/signin`, `/auth/signup`, `/dashboard`). No child auth UI, hashing, or domain-table queries exist in `src/` yet.

## Desired End State

A child can sign up with username + three picture picks + avatar, log in with the same pictures across sessions, and land on a protected `/practice` page showing their identity. Email auth routes and `/dashboard` are gone. Topbar and middleware point to the child flow.

## Key Decisions Made

| Decision | Choice | Why (1 sentence) | Source |
| --- | --- | --- | --- |
| Email auth fate | Replace entirely | PRD is child-only; keeping starter auth adds confusion | Plan |
| Username lookup at login | Service-role server query | RLS blocks anon/authenticated SELECT on `child_profiles` before session exists | Plan |
| Picture-password hash | bcrypt (bcryptjs) | Well-supported on Workers; F-01 column is algorithm-agnostic | Plan |
| Catalog visuals | SVG assets per slug | User chose illustrated tiles over emoji placeholders | Plan |
| Post-auth landing | `/practice` stub | Prepares S-02 entry point; user chose over dashboard/home | Plan |
| Username rules | 4–20 chars, letters + numbers only | User-specified; balances memorability and uniqueness | Plan |
| Failed login UX | Generic error message | Avoids leaking whether a username exists | Plan |
| Signup auth flow | Standard `signUp` + profile INSERT | Works with local confirmations disabled; simplest path | Plan |
| Internal Supabase password | HMAC-derived from username + pepper | Enables `signInWithPassword` after picture verify without storing auth password | Plan |

## Scope

**In scope:**

- Auth foundation (bcrypt, service-role client, Zod, env vars)
- 24 SVG catalog assets + path helper
- Child signup/login pages, forms, API routes
- Protected `/practice` stub
- Retire email auth pages, forms, `/dashboard`
- Middleware + Topbar updates

**Out of scope:**

- Practice session gameplay (S-02)
- Password/avatar change, account deletion, rate limiting
- New DB migrations
- Production deploy / hosted Supabase config (documented only)

## Architecture / Approach

```
Signup:  Browser → POST /api/auth/signup → signUp(synthetic email, derived password)
         → INSERT child_profiles (bcrypt picture hash) → redirect /practice

Login:   Browser → POST /api/auth/signin → service-role lookup by username
         → bcrypt verify picture triple → signInWithPassword(synthetic email, derived password)
         → redirect /practice

Session: Existing cookie middleware (getUser) — child_profiles.id = auth.users.id
```

Picture password (what the child remembers) and Supabase auth password (server-derived, invisible) are separate secrets. Catalog images load via anon SELECT before auth.

## Phases at a Glance

| Phase | What it delivers | Key risk |
| --- | --- | --- |
| 1. Auth foundation | Hashing, admin client, Zod, env vars | `AUTH_PEPPER` must stay stable per environment |
| 2. Catalog assets | 24 SVGs + URL helper | Asset/slug mismatch breaks picker images |
| 3. Child signup | Signup page/API, pickers, profile creation | Orphan auth user if profile INSERT fails |
| 4. Login + cleanup | Signin, `/practice` stub, retire email auth | Hosted email confirmations block signup if not disabled |

**Prerequisites:** F-01 complete (`child-domain-schema` impl reviewed); local Supabase running; Docker for `db reset`.

**Estimated effort:** ~2–3 focused sessions across 4 phases.

## Open Risks & Assumptions

- Hosted Supabase must disable email confirmation for synthetic `{username}@numcio.local` accounts — otherwise signup profile INSERT fails.
- `SUPABASE_SERVICE_ROLE_KEY` and `AUTH_PEPPER` must be set in every runtime environment (local `.dev.vars`, Cloudflare secrets).
- Picture passwords are low entropy (18³ combos per category triple) — acceptable for child MVP; generic login errors mitigate username enumeration only.
- SVG asset creation is the largest pure-design work item in this slice.

## Success Criteria (Summary)

- Child signs up with username, three pictures, and avatar — no email required.
- Same child logs in on a later visit with username + same pictures.
- `/practice` is accessible only when logged in and shows the child's username and avatar.
- `npm run lint` and `npm run build` pass; starter email auth routes are removed.
