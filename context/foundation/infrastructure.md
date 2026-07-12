---
project: numcio
researched_at: 2026-05-30
recommended_platform: Cloudflare Workers
runner_up: Vercel
context_type: mvp
tech_stack:
  language: TypeScript
  framework: Astro 6 SSR (@astrojs/cloudflare v13)
  runtime: Cloudflare Workers (workerd)
---

## Recommendation

**Deploy on Cloudflare Workers.**

Cloudflare Workers is the best fit for numcio's hobby MVP: the repo is already configured with `@astrojs/cloudflare` v13, `wrangler.jsonc`, and Workers Assets — no adapter migration required. The free tier (100,000 requests/day, 10 ms CPU/invocation) covers projected 10k–100k monthly traffic at ~$0, matching the cost-minimization priority. External Supabase Postgres aligns with the interview answer (database stays on Supabase, not co-located). Request/response SSR with no WebSockets or background jobs fits the Workers isolate model. Cloudflare scored 5/5 on all agent-friendly platform criteria, ahead of Vercel (4.5) and Render (4.0 with cost penalty).

## Platform Comparison

| Platform | CLI-first | Managed/Serverless | Agent-readable docs | Stable deploy API | MCP / Integration | Total |
|---|---|---|---|---|---|---|
| Cloudflare | Pass | Pass | Pass | Pass | Pass | **5.0** |
| Vercel | Pass | Pass | Pass | Partial | Pass | **4.5** |
| Netlify | Partial | Pass | Pass | Partial | Pass | **3.5** |
| Fly.io | Pass | Pass | Partial | Pass | Pass | **4.0**¹ |
| Railway | Partial | Pass | Pass | Partial | Pass | **4.0**¹ |
| Render | Partial | Pass | Pass | Partial | Pass | **4.0**¹ |

¹ Cost penalty applied for hobby budget: Fly.io ~$3–4/mo minimum (free tier removed Oct 2024); Railway ~$5/mo Hobby minimum; Render $7/mo for always-on Starter.

### Cloudflare Workers

**CLI-first: Pass.** `wrangler deploy`, `wrangler rollback [<VERSION_ID>]`, and `wrangler tail` cover the full operational loop without a dashboard. All GA as of May 2026.

**Managed/Serverless: Pass.** Workers isolates handle TLS, routing, and scaling. No OS patching or container management.

**Agent-readable docs: Pass.** Official `llms.txt` and `llms-full.txt` at developers.cloudflare.com; markdown source in [cloudflare/cloudflare-docs](https://github.com/cloudflare/cloudflare-docs).

**Stable deploy API: Pass.** `npx wrangler deploy` returns a deterministic URL; version history enables scripted rollback.

**MCP: Pass.** Remote MCP server at [cloudflare/mcp](https://github.com/cloudflare/mcp) (`https://mcp.cloudflare.com/mcp`).

**Cost:** Free tier likely sufficient for hobby scale. Workers Paid ($5/mo) if SSR CPU exceeds 10 ms/invocation routinely.

**Stack fit:** Native — `@astrojs/cloudflare` v13 deploys to Workers (not Pages). Repo already wired.

### Vercel

**CLI-first: Pass.** `vercel deploy --prod`, `vercel logs --follow`. **Stable deploy API: Partial** — Hobby rollback limited to immediately prior production deploy.

**Agent-readable docs: Pass** via `vercel.com/llms.txt`. **MCP: Pass** (GA).

Strong free Hobby tier (1M invocations/mo), but requires swapping to `@astrojs/vercel` and rebuilding deploy config. No advantage over Cloudflare given existing stack wiring and zero migration cost.

### Netlify

**CLI-first: Partial** — no CLI rollback (dashboard-only). **Stable deploy API: Partial** for the same reason.

Credit-based pricing (300 credits/mo free) can burn quickly on SSR compute. Requires `@astrojs/netlify` adapter swap. MCP is GA but operational gaps and cost unpredictability drop it below the shortlist threshold for this project.

### Fly.io

**Agent-readable docs: Partial** — per-page markdown, no official `llms.txt`. **Cost: Fail for hobby budget** — permanent free tier removed; ~$3–4/mo minimum for always-on shared-cpu-1x. Requires `@astrojs/node` + Dockerfile. Viable technically but poor cost fit.

### Railway

Excellent agent docs (`llms.txt`, MCP). **CLI-first: Partial** — rollback dashboard-only. **Cost:** ~$5/mo Hobby minimum after trial. Requires `@astrojs/node` adapter swap. External Supabase makes co-located Postgres redundant.

### Render

Strong agent docs and MCP. Free tier with 15-min idle spin-down (cold starts). **CLI-first: Partial** — rollback via REST API, not CLI subcommand. Always-on Starter is $7/mo. Requires `@astrojs/node` adapter swap.

### Shortlisted Platforms

#### 1. Cloudflare Workers (Recommended)

Already configured in the repo (`wrangler.jsonc`, `@astrojs/cloudflare` v13.5, `wrangler` v4.90). Scored 5/5 on agent-friendly criteria. Free tier covers hobby traffic at $0. Astro 6 SSR + React islands + Supabase auth is the documented, GA path for Workers — not the legacy Pages workflow.

#### 2. Vercel

Second on criteria score (4.5) with a generous Hobby free tier and GA MCP. Gap vs. Cloudflare: requires adapter migration to `@astrojs/vercel`, no existing project wiring, and Hobby commercial-use restrictions if numcio ever monetizes.

#### 3. Render

Third choice for cost-sensitive hobby SSR. Free tier works for sporadic traffic but imposes cold starts (~1 min after 15 min idle). Gap vs. Cloudflare: `@astrojs/node` migration, $7/mo for always-on, and no edge-native runtime despite single-region requirement making edge advantage less critical anyway.

## Anti-Bias Cross-Check: Cloudflare Workers

### Devil's Advocate — Weaknesses

1. **Free-tier CPU ceiling (10 ms/invocation)** — Astro 6 SSR with React 19 islands can exceed this on complex pages, causing intermittent failures or forcing upgrade to Workers Paid ($5/mo).
2. **External Supabase latency** — Every auth check and progress write crosses the network from a Worker isolate to Supabase Postgres; no co-location, and connection behavior differs from a long-lived Node process.
3. **Incomplete Node.js compatibility** — `nodejs_compat` covers many APIs but not all npm packages; native addons and certain filesystem patterns can break at runtime without obvious build-time errors.
4. **Adapter migration confusion** — `@astrojs/cloudflare` v13 dropped Pages in favor of Workers-only deploy; much community content still references the old Pages + Git workflow.
5. **Debugging friction** — Worker isolates, CPU limits, and distributed edge execution make local-vs-production discrepancies harder to diagnose than a single Node container.

### Pre-Mortem — How This Could Fail

The team shipped numcio on Cloudflare Workers because the starter template and free tier looked perfect. For the first two weeks, low traffic masked the problems. Then real children started using it during peak after-school hours. SSR pages with React auth forms routinely hit the **10 ms CPU limit** on the free tier, returning intermittent 503s that looked like "the app is broken" to 7-year-olds. The team upgraded to Workers Paid ($5/mo) but didn't realize **Supabase round-trips from edge Workers** added 100–300 ms per authenticated request — fine for the PRD's 1-second feedback target in testing, but fragile under load.

Meanwhile, `@supabase/ssr` cookie handling behaved differently in local `astro dev` vs production because secrets were split between `.dev.vars`, Wrangler secrets, and `astro:env/server` schema. Session cookies expired randomly. The team spent a week debugging `nodejs_compat` issues with a dependency that worked on Node but failed in Workers. Six months in, they had a working app but **three weeks of MVP budget burned on platform edge cases** that a `$7/mo Render Node container` would never have surfaced. The "free" platform cost them the deadline.

### Unknown Unknowns

- **`astro dev` already runs workerd** — With `@astrojs/cloudflare` v13+, `npm run dev` uses the Workers runtime locally; separate `wrangler dev` is not the primary day-to-day loop, but secrets flow through `.dev.vars` (not just `.env`).
- **Deploy target is Workers, not Pages** — `wrangler.jsonc` uses `main: "@astrojs/cloudflare/entrypoints/server"` with an `assets` binding; Git-connected Pages auto-deploy from `pages_build_output_dir` is the wrong mental model.
- **Supabase + Workers uses HTTP, not raw Postgres** — Use `@supabase/supabase-js` over HTTPS (as the starter does); don't open Postgres connections directly from Workers without Hyperdrive.
- **Preview URL protection** — Preview/staging deployments may expose unfinished child-facing UI publicly unless Cloudflare Access or similar is added.
- **Rollback is version-based, not instant** — `wrangler rollback` reverts the Worker script, but Supabase schema migrations don't roll back with it.

## Operational Story

- **Preview deploys**: No preview deploys configured yet. CI runs lint + build on PRs but does not deploy. To add previews: wire a GitHub Actions job that runs `npm run build && npx wrangler deploy` on PR branches (each deploy gets a workers.dev URL). Protect child-facing previews with [Cloudflare Access](https://developers.cloudflare.com/cloudflare-one/policies/access/) if exposing unfinished UI. Fork PRs need `CLOUDFLARE_API_TOKEN` scoped to the account.
- **Secrets**: Production secrets live in the Cloudflare Workers secrets vault, set via `npx wrangler secret put SUPABASE_URL` and `npx wrangler secret put SUPABASE_KEY`. Local dev uses `.dev.vars` (gitignored, copied from `.env.example`). Astro reads them through `astro:env/server` schema in `astro.config.mjs`. CI build uses GitHub repository secrets (`SUPABASE_URL`, `SUPABASE_KEY`). Rotation: update in Supabase dashboard → `wrangler secret put` → redeploy. Only account admins can read secret values in the Cloudflare dashboard.
- **Rollback**: `npx wrangler deployments list` to find version ID, then `npx wrangler rollback <VERSION_ID>`. Typical revert time: seconds to ~1 minute. Caveat: Supabase migrations applied between deploys do not roll back automatically — plan migration reversibility separately.
- **Approval**: An agent may run `npm run build`, `npx wrangler deploy`, `wrangler tail`, and `wrangler secret put` unattended if credentials are available. Human approval recommended for: first production deploy, primary secret rotation, Supabase schema migrations, and enabling Cloudflare Access policies. Dropping a Supabase database requires human confirmation.
- **Logs**: Runtime logs via `npx wrangler tail` (live stream) or Cloudflare dashboard → Workers → Logs. Deployment history via `npx wrangler deployments list`. MCP alternative: connect [cloudflare/mcp](https://github.com/cloudflare/mcp) for structured observability queries. CI logs via `gh run view --log` on GitHub Actions.

## Risk Register

| Risk | Source | Likelihood | Impact | Mitigation |
|---|---|---|---|---|
| Free-tier 10 ms CPU limit exceeded on SSR + React pages | Devil's advocate | M | H | Profile CPU in `wrangler tail`; optimize SSR payload; budget Workers Paid ($5/mo) if needed |
| Supabase latency from edge Workers degrades sub-1s feedback | Devil's advocate / Pre-mortem | M | M | Keep queries minimal; use Supabase over HTTPS (not raw Postgres); monitor p95 in observability |
| `nodejs_compat` breaks an npm dependency at runtime | Devil's advocate / Unknown unknowns | M | M | Test in `npm run dev` (workerd runtime); check Workers compatibility before adding deps |
| Secrets misconfigured across `.dev.vars`, Wrangler, and GitHub | Pre-mortem / Unknown unknowns | M | H | Maintain checklist: `.dev.vars` for local, `wrangler secret put` for prod, GitHub secrets for CI |
| Outdated Pages deploy docs cause wrong setup | Devil's advocate | L | M | Follow Workers path only (`wrangler.jsonc` + `wrangler deploy`); ignore Pages GitHub tutorials |
| Preview deploys expose unfinished child UI | Unknown unknowns | L | M | Add Cloudflare Access on non-production URLs before sharing with testers |
| Supabase migrations don't roll back with Worker rollback | Unknown unknowns | M | M | Write reversible migrations; test rollback procedure in staging before prod schema changes |

## Getting Started

1. **Authenticate Wrangler** (once): `npx wrangler login` — opens browser OAuth; requires a free Cloudflare account.
2. **Configure local secrets**: `cp .env.example .dev.vars` and fill in `SUPABASE_URL` and `SUPABASE_KEY` from Supabase (`npx supabase status` for local, or Project Settings → API for hosted).
3. **Verify locally**: `npm run dev` — Astro 6 with `@astrojs/cloudflare` v13 runs on workerd locally; no separate `wrangler dev` needed for day-to-day development.
4. **Set production secrets**: `npx wrangler secret put SUPABASE_URL` and `npx wrangler secret put SUPABASE_KEY` (prompts for values interactively).
5. **Deploy**: `npm run build && npx wrangler deploy` — deploys SSR Worker + static assets per `wrangler.jsonc`; returns a `*.workers.dev` URL.

## Out of Scope

The following were not evaluated in this research:
- Docker image configuration
- CI/CD pipeline setup (production auto-deploy on merge)
- Production-scale architecture (multi-region, HA, DR)
