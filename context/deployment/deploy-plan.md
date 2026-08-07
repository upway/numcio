---
project: numcio
platform: Cloudflare Workers
adapter: "@astrojs/cloudflare@13"
wrangler: "4.90"
production_branch: master
secrets:
  - SUPABASE_URL
  - SUPABASE_KEY
  - SUPABASE_SERVICE_ROLE_KEY
  - AUTH_PEPPER
  - SENTRY_DSN
  - SENTRY_ENVIRONMENT
  - PUBLIC_SENTRY_DSN
  - PUBLIC_SENTRY_ENVIRONMENT
related: context/foundation/infrastructure.md
updated_at: 2026-08-07
---

# Cloudflare Integration & Deployment Plan

Phased runbook for deploying **numcio** to Cloudflare Workers with external Supabase. Track progress by checking boxes and updating each phase **Status**.

**Infrastructure decision:** [infrastructure.md](../foundation/infrastructure.md) — Cloudflare Workers (not Pages).

**Stack note:** [tech-stack.md](../foundation/tech-stack.md) originally listed `cloudflare-pages`; this repo uses **Workers** (`wrangler.jsonc`, `@astrojs/cloudflare` v13). Ignore Cloudflare Pages “connect Git + `pages_build_output_dir`” tutorials.

**Confirmed scope:** Local Supabase for dev; hosted Supabase for production. Manual first deploy, then auto-deploy on push to `master` via **Workers Builds**; `wrangler deploy` remains manual fallback.

## Architecture

```mermaid
flowchart LR
  subgraph dev [Local dev]
    DevVars[".dev.vars"]
    LocalSB["Supabase local Docker"]
    AstroDev["npm run dev workerd"]
  end
  subgraph prod [Production]
    HostedSB["Supabase hosted"]
    WranglerSecrets["Wrangler secrets vault"]
    Worker["Cloudflare Worker SSR"]
    Assets["Workers Assets dist/"]
  end
  subgraph cicd [CI split]
    GHA["GitHub Actions: lint + tests + build"]
    CFBuilds["Workers Builds: deploy on master"]
  end
  DevVars --> AstroDev
  LocalSB --> AstroDev
  HostedSB --> Worker
  WranglerSecrets --> Worker
  Worker --> Assets
  GHA -.->|"no deploy"| Worker
  CFBuilds -->|"push master"| Worker
```

## Secrets matrix (three surfaces)

Child auth needs **four** server secrets. Build-time Astro validation only needs URL + anon key; runtime login/signup also need service role + pepper. Sentry DSN + environment are **optional at runtime** (documented here and in `.env.example` / `astro.config.mjs`); events send only when `SENTRY_ENVIRONMENT=production` and a DSN is set.

| Surface | When | Variables | Never commit |
|---------|------|-----------|--------------|
| `.dev.vars` | `npm run dev` (workerd) | `SUPABASE_URL`, `SUPABASE_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `AUTH_PEPPER` (≥ 32 chars, stable per env). Optional: `SENTRY_DSN`, `SENTRY_ENVIRONMENT`, `PUBLIC_SENTRY_DSN`, `PUBLIC_SENTRY_ENVIRONMENT` (leave unset or non-`production` locally) | Yes — gitignored |
| `wrangler secret put` / vars | Production Worker runtime | Auth four names as secrets. Sentry: `SENTRY_DSN` (secret or var), `SENTRY_ENVIRONMENT=production` (**prod Worker only**). Client bundle needs `PUBLIC_SENTRY_DSN` + `PUBLIC_SENTRY_ENVIRONMENT=production` at **build** time (same DSN value; public by design) | Values encrypted in CF vault / Builds UI |
| GitHub repository secrets | CI `npm run build` only | `SUPABASE_URL`, `SUPABASE_KEY` (build-time). Service role + pepper are **not** required for CI build; integration tests use local Docker + committed `.env.test`. Do **not** set Sentry to production in CI — no canary events from CI | Values in GitHub settings |

Build-time env (Workers Builds UI) must match for Astro `astro:env` validation; **runtime** still requires all four Wrangler secrets after deploy.

**Sentry release:** Prefer leaving release unset — `@sentry/cloudflare` picks it up from the `CF_VERSION_METADATA` binding in `wrangler.jsonc`. Optional override: `SENTRY_RELEASE`. **Source maps / `SENTRY_AUTH_TOKEN` are deferred** until Workers Builds auto-deploy exists — do not add an auth token to this matrix yet.

**Test → prod env parity:** Local `.dev.vars` / `.env.test` use local Supabase URLs and demo JWTs. Production Wrangler secrets must use **hosted** project URL + keys and a **prod-only** `AUTH_PEPPER` (changing pepper locks out existing users). Never copy local demo JWTs into Wrangler. Never set `SENTRY_ENVIRONMENT=production` on preview / non-prod Workers.

**Schema parity:** Apply `supabase/migrations/*` to hosted Supabase (`npx supabase db push` or Dashboard SQL) **before** promoting Worker code that depends on new tables/RLS. Worker rollback does **not** revert DB schema. Config smoke (`npm run test:config-smoke`) asserts migration files and this runbook stay explicit — it does not talk to prod.

---

## Phase 0 — Preconditions

**Status:** in progress (2026-05-31)

- [x] Node **22.14.0** installed (see `.nvmrc`) — machine has **v22.18.0**
- [x] `npm ci` succeeds in repo root
- [x] Cloudflare account created (free tier OK for hobby MVP) — `wrangler whoami` OK; Account ID `564cd07c6842566003e42d62984ba971`
- [ ] GitHub access for Workers Builds (install Cloudflare Git app on org/repo if needed)
- [x] Docker available for local Supabase only
- [ ] `npm run lint` passes — **blocked**: CRLF in `10x-cli/` and other paths; `src/` has 20 type-safety errors after CRLF fix
- [x] `npm run build` passes locally (2026-05-31)

### Support step — verify build before deploy

```bash
node -v    # expect v22.14.x
npm ci
npm run build
```

If build fails, fix before Phase 4. CI uses the same build with `SUPABASE_*` from GitHub secrets.

---

## Phase 1 — Local dev (Supabase local + workerd)

**Status:** complete (2026-05-31)

- [x] Copy `.env.example` → `.env` and `.dev.vars` (placeholders — fill after Supabase start or hosted project)
- [x] `npx supabase start` (requires Docker, ~7 GB RAM)
- [x] Paste CLI output into both files (`npx supabase status -o env` → `API_URL` + `ANON_KEY`):

  ```
  SUPABASE_URL=http://127.0.0.1:54321
  SUPABASE_KEY=<anon key from CLI>
  ```

- [x] `npm run dev` — Astro 6 runs on **workerd** (no separate `wrangler dev` for day-to-day); fixed Windows workerd crash after VC++ redist upgrade
- [x] Smoke test: `/auth/signup` 200, `/auth/signin` 200, `/dashboard` → 302 `/auth/signin` when unauthenticated
- [x] Confirm `nodejs_compat` in `wrangler.jsonc` (required for `@supabase/ssr` on Workers)

### Edge case — optional env schema

`astro.config.mjs` marks `SUPABASE_*` as optional. If unset, `src/lib/supabase.ts` returns `null` and auth is disabled (`src/lib/config-status.ts`).

### Support step — `createClient` is null locally

1. Run `npx astro sync`
2. Confirm `.dev.vars` keys are exactly `SUPABASE_URL` and `SUPABASE_KEY` (not `PUBLIC_*`)
3. Restart `npm run dev`

### External reference

- [@supabase/ssr on Workers — nodejs_compat](https://github.com/supabase/supabase/issues/37592)

---

## Phase 2 — Hosted Supabase (production backend)

**Status:** complete (2026-08-07) — hosted project live; Site URL + auth verified against workers.dev

- [x] Create Supabase cloud project (pick region near users)
- [x] Copy **Project URL** + **anon** public key to a password manager — never commit
- [x] Configure Authentication → URL Configuration (updated after Phase 4):
  - **Site URL:** `https://numcio.adam-sadowski.workers.dev`
  - **Redirect URLs:** production URL (+ preview URLs if/when using branch builds)
- [ ] Email confirmation: match product policy (README suggests disabling for fast local/MVP testing)
- [x] Use HTTPS client only — **do not** connect to Postgres directly from Workers (use `@supabase/supabase-js`; Hyperdrive only if you add raw SQL later)
- [ ] **Hosted migration apply before Worker promote:** when `supabase/migrations/` changes, run `npx supabase db push` (linked project) or apply SQL in the hosted Dashboard **before** deploying Worker code that depends on the new schema/RLS. Seed (`supabase/seed.sql`) is for local `db reset` only — do not assume prod catalogs exist unless you seed hosted separately. Re-check after new migrations (e.g. S-11 `wrong_count`).
- [ ] Plan reversible migrations in `supabase/migrations/` — Worker rollback does **not** revert DB schema
- [x] Set remaining runtime secrets on the Worker (see Phase 4): `SUPABASE_SERVICE_ROLE_KEY`, `AUTH_PEPPER` (≥ 32 chars, stable — rotating locks out existing picture-password users)

### Support step — auth redirect mismatch

**Symptom:** Sign-in works locally but fails or loops in production.

**Fix:** Supabase Dashboard → Authentication → URL Configuration — Site URL and redirect allow-list must match production origin exactly (scheme + host; avoid trailing-slash mismatches).

---

## Phase 3 — Cloudflare account & Wrangler auth

**Status:** complete (2026-05-31)

- [x] `npx wrangler login` (one-time browser OAuth)
- [x] `npx wrangler whoami` — Account ID `564cd07c6842566003e42d62984ba971`
- [x] Review `wrangler.jsonc`:
  - `main`: `@astrojs/cloudflare/entrypoints/server` (Astro 6 / adapter v13 — not legacy Pages-only flow)
  - `assets.directory`: `./dist`
  - `compatibility_flags`: includes `nodejs_compat`
  - `observability.enabled`: true
- [x] **Optional:** rename Worker `name` from `10x-astro-starter` → `numcio` before first production deploy (prod URL will be `https://numcio.<subdomain>.workers.dev`)

### Support step — wrong documentation path

If docs mention **Cloudflare Pages** Git integration or `wrangler pages deploy`, they target a different deploy model. This project deploys a **Worker** with static assets binding via `npx wrangler deploy`.

### External references

- [Astro Cloudflare integration](https://docs.astro.build/en/guides/integrations-guide/cloudflare/)
- [@astrojs/cloudflare v13 — entrypoint change](https://github.com/withastro/astro/releases/tag/%40astrojs/cloudflare%4013.0.0)

---

## Phase 4 — Production secrets & first manual deploy

**Status:** complete (2026-08-07) — Worker live; Wrangler auth secrets set; Site URL + prod smoke auth verified

- [x] Set production secrets (interactive — not in `wrangler.jsonc`):
  - [x] `SUPABASE_URL` — present in Wrangler vault (`wrangler secret list`)
  - [x] `SUPABASE_KEY` — hosted **anon** key (not local JWT)
  - [x] `SUPABASE_SERVICE_ROLE_KEY` — hosted service_role (never expose to client)
  - [x] `AUTH_PEPPER` — ≥ 32 random chars; keep stable per environment
  - Verified URL/keys use **hosted** values (`https://<ref>.supabase.co`, not `127.0.0.1`)

  ```bash
  npx wrangler secret put SUPABASE_KEY
  npx wrangler secret put SUPABASE_SERVICE_ROLE_KEY
  npx wrangler secret put AUTH_PEPPER
  ```

- [ ] Confirm hosted migrations from `supabase/migrations/` are applied (`db push` / Dashboard) **before** this deploy if schema changed since last promote — re-check after S-11 / new migrations

- [x] Manual deploy:

  ```bash
  npm run build
  npx wrangler deploy
  ```

  Or: `npm run deploy` (if script added to `package.json`).

- [x] Record production URL: `https://numcio.adam-sadowski.workers.dev`
- [x] Return to Phase 2 — update Supabase Site URL and redirect URLs to `https://numcio.adam-sadowski.workers.dev`
- [x] Smoke test: sign-up → sign-in → progress/practice → sign-out (`/api/auth/signout`) — prod Supabase auth working on workers.dev

### Edge case — session cookies flaky

1. Run `npx wrangler tail` while signing in — confirm `Set-Cookie` headers
2. Browser DevTools → Application → Cookies for worker host
3. Ensure nothing caches authenticated HTML without varying on cookies
4. Middleware calls `getUser()` every request — expect 100–300 ms Supabase round-trip from edge (see infrastructure pre-mortem)

### Edge case — free-tier CPU limit (10 ms / invocation)

**Symptom:** Intermittent 503 on SSR pages with React islands.

**Mitigation:** `wrangler tail` + Workers dashboard CPU metrics; reduce SSR work; budget **Workers Paid** ($5/mo) if needed.

---

## Phase 5 — Auto-deploy on push to `master` (Workers Builds)

**Status:** not started

Platform-owned deploy (not GitHub Actions `wrangler deploy`). GitHub Actions stays **lint + tests + build** (no deploy).

- [ ] Cloudflare dashboard → **Workers & Pages** → your Worker → **Settings → Builds** → Connect GitHub repository
- [ ] Production branch: **`master`**
- [ ] Build command: `npm run build`
- [ ] Deploy command: `npx wrangler deploy`
- [ ] Node version in build environment: **22** (match `.nvmrc`)
- [ ] Add **build** variables/secrets in Builds UI: `SUPABASE_URL`, `SUPABASE_KEY` (for Astro build)
- [ ] Confirm **runtime** secrets from Phase 4 still set in Wrangler vault
- [ ] Push to `master` → verify build log → active deployment updated
- [ ] Confirm `.github/workflows/ci.yml` has **no** deploy job

### Support step — build passes, runtime auth broken

Build-time env ≠ runtime secrets. After rotating Supabase keys: update Builds vars, GitHub secrets, **and** re-run `wrangler secret put` for both keys, then redeploy.

### Manual fallback

```bash
npm run build && npx wrangler deploy
```

### External references

- [Workers Builds — Git integration](https://developers.cloudflare.com/workers/ci-cd/builds/git-integration/)
- [Build configuration](https://developers.cloudflare.com/workers/ci-cd/builds/configuration/)

---

## Phase 6 — Preview / non-production (optional)

**Status:** not started

Recommended before sharing child-facing UI with testers.

- [ ] Enable **Builds for non-production branches** (Settings → Build → Branch control)
- [ ] Preview deploy command (default): `npx wrangler versions upload` — preview URL without promoting to production
- [ ] Protect preview URLs with [Cloudflare Access](https://developers.cloudflare.com/cloudflare-one/policies/access/) before external testers
- [ ] Fork PRs: external contributors cannot use your Cloudflare secrets — maintainer deploy or restrict fork builds

---

## Phase 7 — Custom domain (optional)

**Status:** not started

- [ ] Worker → **Custom Domains** → add domain
- [ ] Configure DNS per dashboard (CNAME/AAAA)
- [ ] Update Supabase Site URL + redirect URLs to `https://yourdomain.com`
- [ ] SSL provisioned automatically by Cloudflare

---

## Phase 8 — Operations & observability

**Status:** not started

- [ ] Live logs: `npx wrangler tail`
- [ ] Deployment history: `npx wrangler deployments list`
- [ ] Rollback: `npx wrangler rollback <VERSION_ID>` (Worker script only — plan DB migration rollback separately)
- [ ] Secret rotation: update Supabase → `wrangler secret put` → redeploy (human approval for production)
- [ ] Optional: [cloudflare/mcp](https://github.com/cloudflare/mcp) for agent-assisted ops
- [ ] Monitor CPU duration and request latency after real traffic
- [ ] **Sentry (errors-only, production only):**
  - [ ] Set `SENTRY_DSN` on the prod Worker (`wrangler secret put SENTRY_DSN` or var)
  - [ ] Set `SENTRY_ENVIRONMENT=production` on the **prod Worker only** (Wrangler var — never on preview)
  - [ ] Build with `PUBLIC_SENTRY_DSN` + `PUBLIC_SENTRY_ENVIRONMENT=production` so the browser SDK can send (same DSN value)
  - [ ] Confirm `wrangler.jsonc` has `version_metadata.binding` = `CF_VERSION_METADATA` (release tagging)
  - [ ] Soft disable: unset DSN or set environment away from `production` (no code rollback needed)
  - [ ] Source maps / `SENTRY_AUTH_TOKEN` — **deferred** until auto-deploy (Phase 5)

### Sentry manual verify checklist

Prove capture without CI spam. CI must **not** post canary events to the real Sentry project.

1. Set prod secrets/vars above; redeploy so `main` (`sentry.server.config.ts`) + version metadata apply.
2. Trigger one unhandled **server** error and one **client** island error (temporary test route/button OK).
3. Confirm two Issues (or related events) in Sentry with `environment=production` and a non-empty **release** id.
4. Inspect payloads: no child username / email / request body; no `setUser` PII.
5. Run `npm run dev` locally with environment unset or non-`production` — confirm **no** new Issues.
6. Remove any temporary test-only routes/buttons before considering the change done.

---

## Phase 9 — Post-deploy validation checklist

**Status:** not started

- [ ] Unauthenticated `GET /dashboard` → redirect to `/auth/signin`
- [ ] Sign-up flow (and confirm-email page if confirmation enabled)
- [ ] Sign-in → access `/dashboard`
- [ ] Sign-out clears session
- [ ] `npm run lint` clean; GitHub Actions CI green on PR
- [ ] No secrets in git, `wrangler.jsonc`, or committed build artifacts
- [ ] Production URL documented in team notes (not in repository)
- [ ] Sentry Phase 8 verify checklist completed (or soft-disabled intentionally)

---

## Risk register → support steps

From [infrastructure.md](../foundation/infrastructure.md).

| Risk | Likelihood | Impact | Support step |
|------|------------|--------|--------------|
| Free-tier 10 ms CPU exceeded on SSR + React | M | H | Phase 4 CPU edge case; `wrangler tail`; Workers Paid upgrade |
| Supabase latency from edge Workers | M | M | Minimize middleware work; single `getUser()` per request |
| `nodejs_compat` breaks npm dependency | M | M | Test with `npm run dev`; check Workers compatibility before new deps |
| Secrets misconfigured across three surfaces | M | H | Secrets matrix above; Phase 4 + Phase 5 support steps |
| Outdated Pages deploy docs | L | M | Phase 3 “wrong documentation path” |
| Preview deploys expose child UI | L | M | Phase 6 — Cloudflare Access |
| Supabase migrations don’t roll back with Worker | M | M | Phase 2 — reversible migrations; test rollback in staging |

---

## External references

| Topic | Link |
|-------|------|
| Astro + Cloudflare | https://docs.astro.build/en/guides/integrations-guide/cloudflare/ |
| Adapter v13 entrypoint | https://github.com/withastro/astro/releases/tag/%40astrojs/cloudflare%4013.0.0 |
| Workers Builds config | https://developers.cloudflare.com/workers/ci-cd/builds/configuration/ |
| Supabase + Astro auth | https://supabase.com/docs/guides/auth/quickstarts/astrojs |
| Infrastructure decision | [../foundation/infrastructure.md](../foundation/infrastructure.md) |

---

## Quick command reference

```bash
# Local
cp .env.example .dev.vars
npx supabase start
npm run dev

# Production secrets (once per rotation) — all four required for child auth
npx wrangler secret put SUPABASE_URL
npx wrangler secret put SUPABASE_KEY
npx wrangler secret put SUPABASE_SERVICE_ROLE_KEY
npx wrangler secret put AUTH_PEPPER

# Sentry (prod Worker only — optional until you want live capture)
npx wrangler secret put SENTRY_DSN
# Prefer a Wrangler var for environment (not a secret): SENTRY_ENVIRONMENT=production
# Build-time client: PUBLIC_SENTRY_DSN + PUBLIC_SENTRY_ENVIRONMENT=production
# Source maps / SENTRY_AUTH_TOKEN deferred until auto-deploy

# Hosted schema (before Worker promote when migrations change)
npx supabase db push

# Manual deploy
npm run build && npx wrangler deploy

# Config / env parity smoke (no prod network)
npm run test:config-smoke

# Operations
npx wrangler tail
npx wrangler deployments list
npx wrangler rollback <VERSION_ID>
```
