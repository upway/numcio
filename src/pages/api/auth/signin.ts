import type { APIRoute } from "astro";
import { createClient } from "@/lib/supabase";
import { childSignInSchema } from "@/lib/validators/child-auth";
import {
  lookupChildByUsername,
  verifyPicturePassword,
  canonicalTriple,
  syntheticEmail,
  deriveInternalPassword,
  isAuthPepperConfigured,
} from "@/lib/child-auth";

export const prerender = false;

const GENERIC_ERROR = "Hmm, that didn't work. Try again.";

function redirectError(context: Parameters<APIRoute>[0], message: string) {
  return context.redirect(`/auth/signin?error=${encodeURIComponent(message)}`);
}

export const POST: APIRoute = async (context) => {
  const form = await context.request.formData();
  const parsed = childSignInSchema.safeParse({
    username: form.get("username"),
    fruit_slug: form.get("fruit_slug"),
    animal_slug: form.get("animal_slug"),
    food_slug: form.get("food_slug"),
  });

  if (!parsed.success) {
    return redirectError(context, GENERIC_ERROR);
  }

  const { username, fruit_slug, animal_slug, food_slug } = parsed.data;

  const supabase = createClient(context.request.headers, context.cookies);
  if (!supabase || !isAuthPepperConfigured()) {
    return redirectError(context, "Sign in is not available right now.");
  }

  // Service-role lookup (RLS blocks reads before a session exists). Generic
  // errors below avoid revealing whether a username exists.
  const child = await lookupChildByUsername(username);
  if (!child) {
    return redirectError(context, GENERIC_ERROR);
  }

  const ok = await verifyPicturePassword(canonicalTriple(fruit_slug, animal_slug, food_slug), child.password_hash);
  if (!ok) {
    return redirectError(context, GENERIC_ERROR);
  }

  // Establish the cookie session on the SSR client after picture verification.
  const { error } = await supabase.auth.signInWithPassword({
    email: syntheticEmail(username),
    password: deriveInternalPassword(username),
  });

  if (error) {
    return redirectError(context, GENERIC_ERROR);
  }

  return context.redirect("/practice");
};
