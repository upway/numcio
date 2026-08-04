/** Fixture usernames — deterministic, lowercase, 4–20 alphanumeric. */
export const CHILD_A_USERNAME = "testa";
export const CHILD_B_USERNAME = "testb";

/** Picture-password slugs from `supabase/seed.sql` (child A: apple/dog/pizza). */
export const CHILD_A_PICTURES = {
  fruit_slug: "apple",
  animal_slug: "dog",
  food_slug: "pizza",
} as const;

/** Picture-password slugs for child B (banana/cat/bread). */
export const CHILD_B_PICTURES = {
  fruit_slug: "banana",
  animal_slug: "cat",
  food_slug: "bread",
} as const;

/** Avatar ids from seed insertion order (`rocket` = 1, `star` = 2). */
export const CHILD_A_AVATAR_ID = 1;
export const CHILD_B_AVATAR_ID = 2;

/** Warm-up (addition-up-to-10) practice set from `supabase/seed.sql`. */
export const PRACTICE_SET_ID = "a0000000-0000-4000-8000-000000000001";
/** Practice (addition-up-to-20) practice set from `supabase/seed.sql`. */
export const PRACTICE_SET_PRACTICE_ID = "a0000000-0000-4000-8000-000000000002";
/** Challenge (addition-up-to-100) practice set from `supabase/seed.sql`. */
export const PRACTICE_SET_CHALLENGE_ID = "a0000000-0000-4000-8000-000000000003";

/** All seeded addition tiers — catalog smoke asserts each id exists.
 *  Playwright seed duplicates these in tests/scripts/seed-playwright-database.mjs — keep in sync. */
export const PRACTICE_SET_IDS = [PRACTICE_SET_ID, PRACTICE_SET_PRACTICE_ID, PRACTICE_SET_CHALLENGE_ID] as const;

/** Matches `src/pages/api/auth/signin.ts` — sign-in generic error copy. */
export const GENERIC_ERROR = "Hmm, that didn't work. Try again.";
