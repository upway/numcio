---
starter_id: 10x-astro-starter
package_manager: npm
project_name: numcio
hints:
  language_family: js
  team_size: solo
  deployment_target: cloudflare-pages
  ci_provider: github-actions
  ci_default_flow: auto-deploy-on-merge
  bootstrapper_confidence: first-class
  path_taken: standard
  quality_override: false
  self_check_answers: null
  has_auth: true
  has_payments: false
  has_realtime: false
  has_ai: false
  has_background_jobs: false
---

## Why this stack

numcio is a browser-only web app for ages 7–9 with a 3-week after-hours MVP, medium scale, and must-have username/PIN auth plus cross-session progress. The recommended default for web apps in JavaScript/TypeScript — 10x Astro Starter (Astro, React islands, TypeScript, Supabase, Cloudflare) — ships auth, PostgreSQL, and edge deploy in one opinionated stack that passes all four agent-friendly gates. Supabase covers child accounts and session summaries without email; Cloudflare Pages matches the starter default you chose. Payments, realtime, AI, and background jobs are out of scope per the PRD. CI on GitHub Actions with auto-deploy-on-merge follows the starter’s standard solo path.
