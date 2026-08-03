import { defineMiddleware } from "astro:middleware";
import { createClient } from "@/lib/supabase";

/** Paths that require a signed-in child. Guests are redirected to sign-in. */
const PROTECTED_ROUTES = ["/progress"] as const;

function normalizePathname(pathname: string): string {
  if (pathname.length > 1 && pathname.endsWith("/")) {
    return pathname.slice(0, -1);
  }
  return pathname;
}

export const onRequest = defineMiddleware(async (context, next) => {
  const supabase = createClient(context.request.headers, context.cookies);

  if (supabase) {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    context.locals.user = user ?? null;
  } else {
    context.locals.user = null;
  }

  const pathname = normalizePathname(context.url.pathname);
  if ((PROTECTED_ROUTES as readonly string[]).includes(pathname) && !context.locals.user) {
    return context.redirect("/auth/signin");
  }

  return next();
});
