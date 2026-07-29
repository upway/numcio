# Deferrals — testing-mobile-smoke-single-viewport

Known gaps and follow-ups outside this change's browser-smoke scope.

## CI e2e gate

**Observed behavior:** Playwright e2e runs locally (`npm run test:e2e`) but is not a required CI job.

**Phase 4 decision:** **Deferred** (cost × signal). See `context/changes/testing-ci-quality-gates/deferrals.md`. CI now runs config smoke + unit + integration (Docker Supabase) + build; e2e stays local.

**Future sketch:** Optional non-blocking/nightly job with fail-closed seed — not every-PR required gate.

## Signup happy-path e2e

**Observed behavior:** Mobile auth smoke covers sign-in happy path + wrong-password / unknown-user visible `GENERIC_ERROR` parity. Sign-up happy path is not exercised in the browser.

**Deferred to:** Optional follow-up if signup layout regressions appear; login + error parity is enough for risk #1 layout signal. Sign-up intentionally returns distinct error messages (not parity with wrong username).

## axe-core touch targets

**Observed behavior:** No automated accessibility / touch-target audit. Picture picker uses `min-h-[44px]`; other controls may fall short (see below).

**Deferred to:** Optional after Phase 3 per `context/foundation/test-plan.md` §4 (axe-core row). Revisit if manual review finds repeated touch-target gaps.

## Submit button ~36px vs 44px target

**Observed behavior:** Auth submit uses shadcn `Button` default/`h-9` (~36px), below the 44px PRD touch target used by picture-picker cells. Manual headed runs still succeed on iPhone 13 emulation.

**Deferred to:** Product/UI polish; document only — not fixed in this smoke rollout.

## Rocket Lottie flakiness

**Observed behavior:** Rocket progress bar is `aria-hidden`; Lottie frames are non-deterministic. E2e asserts the `.h-16` timer container visibility (and uses `reducedMotion: "reduce"`) instead of animation frames.

**Deferred to:** Keep container-only oracle unless a deterministic visual tool is justified. Do not assert Lottie frame content in CI.

## Start button h-10 vs Check min-h-12

**Observed behavior:** Practice **Start** uses `size="lg"` (`h-10`); in-session **Check** uses `min-h-12`. Touch-target inconsistency on mobile.

**Deferred to:** UI consistency pass; not required for risk #2 session-start oracle.

## Child empty-catalog UX

**Observed behavior:** When the SSR catalog is empty (unseeded / DB unreachable), child mode shows muted "No practice sets available yet." without `role="alert"`. Guest mode uses a stronger alert banner. Happy-path e2e with seeded Supabase is the protection signal.

**Deferred to:** Product UX improvement; note in research / future a11y work.

## Simulating DB outage mid-run in e2e

**Observed behavior:** No browser test stops Supabase mid-session or forces an empty catalog after login. Outage is only observable manually (stop Supabase → empty/disabled **Start** on desktop and mobile).

**Deferred to:** Follow-up if mid-run resilience becomes a product requirement; expensive and flake-prone for current MVP.
