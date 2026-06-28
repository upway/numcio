import { z } from "zod";

/** Username: 4–20 lowercase alphanumeric. Trimmed and lowercased before checks. */
export const usernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9]{4,20}$/, "Pick a name with 4–20 letters and numbers only.");

const slugSchema = z.string().trim().toLowerCase().min(1, "Pick one picture from each row.").max(64);

/** The three picture-password picks (validated against the catalog server-side). */
export const picturePasswordSchema = z.object({
  fruit_slug: slugSchema,
  animal_slug: slugSchema,
  food_slug: slugSchema,
});

/** Avatar id: positive integer (coerced from form string). */
export const avatarIdSchema = z.coerce.number().int().positive("Pick an avatar.");

export const childSignUpSchema = z.object({
  username: usernameSchema,
  fruit_slug: slugSchema,
  animal_slug: slugSchema,
  food_slug: slugSchema,
  avatar_id: avatarIdSchema,
});

export const childSignInSchema = z.object({
  username: usernameSchema,
  fruit_slug: slugSchema,
  animal_slug: slugSchema,
  food_slug: slugSchema,
});

export type ChildSignUpInput = z.infer<typeof childSignUpSchema>;
export type ChildSignInInput = z.infer<typeof childSignInSchema>;
