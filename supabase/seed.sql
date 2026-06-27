-- Seed data for child domain schema (F-01)
-- Idempotent: safe to re-run via `npx supabase db reset`

-- ---------------------------------------------------------------------------
-- password_images — 6 per category (18 total)
-- ---------------------------------------------------------------------------
insert into public.password_images (category, slug, label) values
  ('fruit', 'apple', 'Apple'),
  ('fruit', 'banana', 'Banana'),
  ('fruit', 'orange', 'Orange'),
  ('fruit', 'grape', 'Grape'),
  ('fruit', 'strawberry', 'Strawberry'),
  ('fruit', 'watermelon', 'Watermelon'),
  ('animal', 'dog', 'Dog'),
  ('animal', 'cat', 'Cat'),
  ('animal', 'rabbit', 'Rabbit'),
  ('animal', 'bear', 'Bear'),
  ('animal', 'lion', 'Lion'),
  ('animal', 'penguin', 'Penguin'),
  ('food', 'pizza', 'Pizza'),
  ('food', 'bread', 'Bread'),
  ('food', 'cookie', 'Cookie'),
  ('food', 'cake', 'Cake'),
  ('food', 'taco', 'Taco'),
  ('food', 'soup', 'Soup')
on conflict (slug) do nothing;

-- ---------------------------------------------------------------------------
-- avatars — 6 static choices
-- ---------------------------------------------------------------------------
insert into public.avatars (slug, label) values
  ('rocket', 'Rocket'),
  ('star', 'Star'),
  ('dino', 'Dinosaur'),
  ('cat', 'Cat'),
  ('robot', 'Robot'),
  ('rainbow', 'Rainbow')
on conflict (slug) do nothing;

-- ---------------------------------------------------------------------------
-- practice_sets — addition up to 10
-- ---------------------------------------------------------------------------
insert into public.practice_sets (id, slug, title, operation, max_operand)
values (
  'a0000000-0000-4000-8000-000000000001',
  'addition-up-to-10',
  'Addition up to 10',
  'addition',
  10
)
on conflict (slug) do nothing;

-- ---------------------------------------------------------------------------
-- practice_problems — 25 unique pairs, sum <= 10
-- ---------------------------------------------------------------------------
insert into public.practice_problems (practice_set_id, operand_a, operand_b) values
  ('a0000000-0000-4000-8000-000000000001', 0, 0),
  ('a0000000-0000-4000-8000-000000000001', 0, 1),
  ('a0000000-0000-4000-8000-000000000001', 0, 2),
  ('a0000000-0000-4000-8000-000000000001', 0, 3),
  ('a0000000-0000-4000-8000-000000000001', 0, 4),
  ('a0000000-0000-4000-8000-000000000001', 0, 5),
  ('a0000000-0000-4000-8000-000000000001', 1, 1),
  ('a0000000-0000-4000-8000-000000000001', 1, 2),
  ('a0000000-0000-4000-8000-000000000001', 1, 3),
  ('a0000000-0000-4000-8000-000000000001', 1, 4),
  ('a0000000-0000-4000-8000-000000000001', 1, 5),
  ('a0000000-0000-4000-8000-000000000001', 1, 9),
  ('a0000000-0000-4000-8000-000000000001', 2, 2),
  ('a0000000-0000-4000-8000-000000000001', 2, 3),
  ('a0000000-0000-4000-8000-000000000001', 2, 4),
  ('a0000000-0000-4000-8000-000000000001', 2, 5),
  ('a0000000-0000-4000-8000-000000000001', 3, 3),
  ('a0000000-0000-4000-8000-000000000001', 3, 4),
  ('a0000000-0000-4000-8000-000000000001', 3, 5),
  ('a0000000-0000-4000-8000-000000000001', 3, 7),
  ('a0000000-0000-4000-8000-000000000001', 4, 4),
  ('a0000000-0000-4000-8000-000000000001', 4, 5),
  ('a0000000-0000-4000-8000-000000000001', 4, 6),
  ('a0000000-0000-4000-8000-000000000001', 5, 5),
  ('a0000000-0000-4000-8000-000000000001', 6, 4)
on conflict (practice_set_id, operand_a, operand_b) do nothing;
