-- Child domain schema: catalogs, profiles, practice data, session history (F-01)

-- ---------------------------------------------------------------------------
-- password_images — picture-password catalog (anon-readable for signup UI)
-- ---------------------------------------------------------------------------
create table public.password_images (
  id smallserial primary key,
  category text not null check (category in ('fruit', 'animal', 'food')),
  slug text not null unique,
  label text not null
);

alter table public.password_images enable row level security;

create policy "password_images_select_anon"
  on public.password_images
  for select
  to anon
  using (true);

create policy "password_images_select_authenticated"
  on public.password_images
  for select
  to authenticated
  using (true);

-- ---------------------------------------------------------------------------
-- avatars — static avatar choices (anon-readable for signup UI)
-- ---------------------------------------------------------------------------
create table public.avatars (
  id smallserial primary key,
  slug text not null unique,
  label text not null
);

alter table public.avatars enable row level security;

create policy "avatars_select_anon"
  on public.avatars
  for select
  to anon
  using (true);

create policy "avatars_select_authenticated"
  on public.avatars
  for select
  to authenticated
  using (true);

-- ---------------------------------------------------------------------------
-- child_profiles — linked to auth.users (id = auth.uid())
-- ---------------------------------------------------------------------------
create table public.child_profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text not null unique,
  password_hash text not null,
  avatar_id smallint not null references public.avatars (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.child_profiles enable row level security;

create policy "child_profiles_select_own"
  on public.child_profiles
  for select
  to authenticated
  using (id = auth.uid());

create policy "child_profiles_insert_own"
  on public.child_profiles
  for insert
  to authenticated
  with check (id = auth.uid());

create policy "child_profiles_update_own"
  on public.child_profiles
  for update
  to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

-- keep updated_at current on every UPDATE
create extension if not exists moddatetime schema extensions;

create trigger child_profiles_set_updated_at
  before update on public.child_profiles
  for each row
  execute function extensions.moddatetime (updated_at);

-- ---------------------------------------------------------------------------
-- practice_sets — MVP addition only
-- ---------------------------------------------------------------------------
create table public.practice_sets (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  operation text not null default 'addition',
  max_operand smallint not null default 10
);

alter table public.practice_sets enable row level security;

create policy "practice_sets_select_authenticated"
  on public.practice_sets
  for select
  to authenticated
  using (true);

-- ---------------------------------------------------------------------------
-- practice_problems — unique pairs per set
-- ---------------------------------------------------------------------------
create table public.practice_problems (
  id uuid primary key default gen_random_uuid(),
  practice_set_id uuid not null references public.practice_sets (id) on delete cascade,
  operand_a smallint not null,
  operand_b smallint not null,
  unique (practice_set_id, operand_a, operand_b)
);

alter table public.practice_problems enable row level security;

create policy "practice_problems_select_authenticated"
  on public.practice_problems
  for select
  to authenticated
  using (true);

-- ---------------------------------------------------------------------------
-- practice_sessions — per-child session history
-- ---------------------------------------------------------------------------
create table public.practice_sessions (
  id uuid primary key default gen_random_uuid(),
  child_id uuid not null references public.child_profiles (id) on delete cascade,
  practice_set_id uuid not null references public.practice_sets (id),
  score smallint not null check (score >= 0),
  duration_seconds integer not null check (duration_seconds > 0),
  completed_at timestamptz not null default now()
);

create index practice_sessions_child_completed_at_idx
  on public.practice_sessions (child_id, completed_at desc);

alter table public.practice_sessions enable row level security;

create policy "practice_sessions_select_own"
  on public.practice_sessions
  for select
  to authenticated
  using (child_id = auth.uid());

create policy "practice_sessions_insert_own"
  on public.practice_sessions
  for insert
  to authenticated
  with check (child_id = auth.uid());
