import type { APIRoute } from "astro";
import * as Sentry from "@sentry/cloudflare";
import { createClient } from "@/lib/supabase";
import { createAdminClient } from "@/lib/supabase-admin";
import { childSignUpSchema } from "@/lib/validators/child-auth";
import {
  syntheticEmail,
  deriveInternalPassword,
  canonicalTriple,
  hashPicturePassword,
  isAuthPepperConfigured,
} from "@/lib/child-auth";

export const prerender = false;

function redirectError(context: Parameters<APIRoute>[0], message: string) {
  return context.redirect(`/auth/signup?error=${encodeURIComponent(message)}`);
}

export const POST: APIRoute = async (context) => {
  const form = await context.request.formData();
  const parsed = childSignUpSchema.safeParse({
    username: form.get("username"),
    fruit_slug: form.get("fruit_slug"),
    animal_slug: form.get("animal_slug"),
    food_slug: form.get("food_slug"),
    avatar_id: form.get("avatar_id"),
  });

  if (!parsed.success) {
    const message = parsed.error.issues[0]?.message ?? "Please check your picks and try again.";
    return redirectError(context, message);
  }

  const { username, fruit_slug, animal_slug, food_slug, avatar_id } = parsed.data;

  const supabase = createClient(context.request.headers, context.cookies);
  const admin = createAdminClient();
  if (!supabase || !admin || !isAuthPepperConfigured()) {
    return redirectError(context, "Sign up is not available right now.");
  }

  // Validate avatar and picture slugs against the catalog (reject tampered input).
  const [avatarRes, imagesRes] = await Promise.all([
    admin.from("avatars").select("id").eq("id", avatar_id).maybeSingle(),
    admin.from("password_images").select("slug, category").in("slug", [fruit_slug, animal_slug, food_slug]),
  ]);

  // Treat query failures as transient — never let an errored read look like
  // "avatar missing" or "username free" and fall through to account creation.
  if (avatarRes.error || imagesRes.error) {
    return redirectError(context, "We couldn't create your account. Try again.");
  }

  if (!avatarRes.data) {
    return redirectError(context, "That avatar isn't available. Pick another.");
  }

  const images = imagesRes.data;
  const matches =
    images.some((i) => i.slug === fruit_slug && i.category === "fruit") &&
    images.some((i) => i.slug === animal_slug && i.category === "animal") &&
    images.some((i) => i.slug === food_slug && i.category === "food");
  if (!matches) {
    return redirectError(context, "Those pictures aren't valid. Try again.");
  }

  // Username uniqueness (acceptable to reveal — usernames are public identifiers).
  const existing = await admin.from("child_profiles").select("id").eq("username", username).maybeSingle();
  if (existing.error) {
    return redirectError(context, "We couldn't create your account. Try again.");
  }
  if (existing.data) {
    return redirectError(context, "That name is already taken. Pick another.");
  }

  const passwordHash = await hashPicturePassword(canonicalTriple(fruit_slug, animal_slug, food_slug));
  const email = syntheticEmail(username);
  const password = deriveInternalPassword(username);

  // Admin createUser with email_confirm: true — hosted Supabase often has
  // "Confirm email" on, which makes cookie signUp() return no session and
  // breaks the RLS-gated profile INSERT. Seed/tests use this same path.
  const { data: createData, error: createError } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });

  if (createError) {
    Sentry.captureException(createError, {
      tags: { context: "signup_create_user" },
      extra: {
        message: createError.message,
        status: createError.status,
        code: createError.code,
      },
    });
    return redirectError(context, "We couldn't create your account. Try again.");
  }

  const userId = createData.user.id;

  const { error: profileError } = await admin.from("child_profiles").insert({
    id: userId,
    username,
    password_hash: passwordHash,
    avatar_id,
  });

  if (profileError) {
    // Roll back the orphan auth user so the username is reusable on retry.
    // Surface cleanup failures: a surviving orphan permanently blocks reuse of
    // this username/synthetic email.
    const { error: cleanupError } = await admin.auth.admin.deleteUser(userId);
    if (cleanupError) {
      // Ops-critical: orphan auth user blocks username reuse. No userId/username/email.
      Sentry.captureException(cleanupError, {
        tags: { context: "signup_orphan_cleanup" },
        extra: {
          message: cleanupError.message,
          status: cleanupError.status,
          code: cleanupError.code,
        },
      });
    }
    return redirectError(context, "We couldn't finish creating your account. Try again.");
  }

  // Establish the cookie session after the account exists (confirmed).
  const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
  if (signInError) {
    // Account is usable — child can sign in manually. Do not roll back.
    return redirectError(context, "Account created — please sign in.");
  }

  return context.redirect("/practice");
};
