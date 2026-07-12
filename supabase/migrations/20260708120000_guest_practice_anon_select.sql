-- Allow anonymous reads of practice catalog for guest practice sessions (S-03)
--
-- Intentionally public-readable (using true), matching avatars/password_images catalog
-- pattern. No PII in these tables. practice_sessions policies remain authenticated-only.
-- Tighten (e.g. is_public column or slug filter) when non-public practice sets exist.

create policy "practice_sets_select_anon"
  on public.practice_sets
  for select
  to anon
  using (true);

create policy "practice_problems_select_anon"
  on public.practice_problems
  for select
  to anon
  using (true);
