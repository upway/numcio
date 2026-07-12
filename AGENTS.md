# Repository Guidelines

Astro 6 SSR app (React 19 islands, Tailwind 4, Supabase, Cloudflare Workers). Architecture, auth, conventions, commands, and environment: `@CLAUDE.md`.

## Hard Rules

Follow `@CLAUDE.md` (Rendering mode, Auth flow, Key conventions, Environment). `context/` and `10x-cli/` are course tooling, not app runtime — do not import from them in `src/`.

## Project Structure

Layout and app paths: `@CLAUDE.md` (Architecture). Course tooling only: `context/`, `10x-cli/` (see Hard Rules).

## Commands & code quality

- Scripts and pre-commit: `@package.json`
- Node **22.14.0**: `@.nvmrc`
- Local Supabase and deploy: `@CLAUDE.md` (Environment)
- Lint and TypeScript: `@eslint.config.js`, `@tsconfig.json` — run `npm run lint` before commit
- New shadcn components: `npx shadcn@latest add [name]` → `src/components/ui/` (see `@CLAUDE.md` Key conventions)

## Testing Guidelines

No app test runner configured; `10x-cli/` has separate tests.

## Commit & Pull Request Guidelines

No commit-prefix convention yet (single `init` commit). PRs to `master` must pass CI in `@.github/workflows/ci.yml` (`astro sync`, lint, build; needs `SUPABASE_*` secrets).
