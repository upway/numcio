-- Allow anonymous reads of practice catalog for guest practice sessions (S-03)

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
