---
bootstrapped_at: 2026-05-28T18:18:01Z
starter_id: 10x-astro-starter
starter_name: "10x Astro Starter (Astro + Supabase + Cloudflare)"
project_name: numcio
language_family: js
package_manager: npm
cwd_strategy: git-clone
bootstrapper_confidence: first-class
phase_3_status: ok
audit_command: "npm audit --json"
---

## Hand-off

```yaml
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
```

numcio is a browser-only web app for ages 7–9 with a 3-week after-hours MVP, medium scale, and must-have username/PIN auth plus cross-session progress. The recommended default for web apps in JavaScript/TypeScript — 10x Astro Starter (Astro, React islands, TypeScript, Supabase, Cloudflare) — ships auth, PostgreSQL, and edge deploy in one opinionated stack that passes all four agent-friendly gates. Supabase covers child accounts and session summaries without email; Cloudflare Pages matches the starter default you chose. Payments, realtime, AI, and background jobs are out of scope per the PRD. CI on GitHub Actions with auto-deploy-on-merge follows the starter's standard solo path.

## Pre-scaffold verification

| Signal             | Value                                              | Severity | Notes                                      |
| ------------------ | -------------------------------------------------- | -------- | ------------------------------------------ |
| npm package        | not run                                            | —        | `cmd_template` uses `git clone`; npm skipped |
| GitHub repo        | przeprogramowani/10x-astro-starter pushed 2026-05-17 | fresh    | via GitHub REST API (`gh` unavailable)     |

## Scaffold log

**Resolved invocation**: `git clone https://github.com/przeprogramowani/10x-astro-starter .bootstrap-scaffold && cd .bootstrap-scaffold && npm install`

**Strategy**: git-clone

**Exit code**: 0

**Files moved**: 20

**Conflicts (.scaffold siblings)**: none

**.gitignore handling**: moved silently

**.bootstrap-scaffold cleanup**: deleted

## Post-scaffold audit

**Tool**: npm audit --json

**Summary**: 0 CRITICAL, 1 HIGH, 9 MODERATE, 0 LOW

**Direct vs transitive**: 0/0/2/0 direct of total 0/1/9/0 (npm `isDirect` per advisory)

#### CRITICAL findings

None.

#### HIGH findings

- **devalue** (transitive) — GHSA-77vg-94rm-hx3p: Svelte devalue: DoS via sparse array deserialization. Range `>=5.6.3 <=5.8.0`. Fix available.

#### MODERATE findings

- **@astrojs/check** (direct) — via `@astrojs/language-server`
- **@astrojs/language-server** (transitive) — via `volar-service-yaml`
- **@cloudflare/vite-plugin** (transitive) — via `miniflare`, `wrangler`, `ws`
- **miniflare** (transitive)
- **volar-service-yaml** (transitive)
- **wrangler** (direct)
- **ws** (transitive)
- **yaml** (transitive)
- **yaml-language-server** (transitive)

#### LOW / INFO findings

None.

## Hints recorded but not acted on

| Hint                       | Value                              |
| -------------------------- | ---------------------------------- |
| bootstrapper_confidence    | first-class                        |
| quality_override           | false                              |
| path_taken                 | standard                           |
| self_check_answers         | null                               |
| team_size                  | solo                               |
| deployment_target          | cloudflare-pages                   |
| ci_provider                | github-actions                     |
| ci_default_flow            | auto-deploy-on-merge               |
| has_auth                   | true                               |
| has_payments               | false                              |
| has_realtime               | false                              |
| has_ai                     | false                              |
| has_background_jobs        | false                              |

## Next steps

Next: a future skill will set up agent context (CLAUDE.md, AGENTS.md). For now, your project is scaffolded and verified — happy hacking.

Useful manual steps in the meantime:
- `git init` (if you have not already) to start your own repo history.
- Review any `.scaffold` siblings the conflict policy created and decide which version of each file to keep.
- Address audit findings per your project's risk tolerance — the full breakdown is in this log.
