-- Add nullable wrong_count so progress can show good vs misses for new sessions.
-- Historical rows stay null (no backfill). Existing RLS unchanged.

alter table public.practice_sessions
  add column wrong_count smallint null
  constraint practice_sessions_wrong_count_nonnegative
  check (wrong_count is null or wrong_count >= 0);
