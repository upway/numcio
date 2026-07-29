# Deployment context

Deployment artifacts for **numcio** — how the app reaches production on Cloudflare Workers with external Supabase.

## Documents

| File | Purpose |
|------|---------|
| [deploy-plan.md](./deploy-plan.md) | Phased, checkbox-tracked runbook: local dev → manual deploy → Workers Builds auto-deploy → ops |
| [../foundation/infrastructure.md](../foundation/infrastructure.md) | Platform decision, risk register, anti-bias cross-check (source of truth for *why* Workers) |
| [../foundation/tech-stack.md](../foundation/tech-stack.md) | Stack hand-off (`deployment_target`, CI provider) |

## Where to start

1. Read [infrastructure.md](../foundation/infrastructure.md) for the recommendation summary.
2. Execute phases in [deploy-plan.md](./deploy-plan.md) in order; update checkboxes and **Status** as you go.
3. App-specific env and Supabase setup: [README.md](../../README.md) (repo root).

## CI vs deploy

| System | Role |
|--------|------|
| GitHub Actions (`.github/workflows/ci.yml`) | Lint, config smoke, unit + integration (Docker Supabase), build on push/PR — **no deploy** |
| Cloudflare Workers Builds | Auto-deploy on push to `master` |
| `npx wrangler deploy` | Manual fallback anytime |

Runtime Worker secrets (all four): see [deploy-plan.md](./deploy-plan.md) secrets matrix. Config smoke: `npm run test:config-smoke`.
