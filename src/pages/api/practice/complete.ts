import type { APIRoute } from "astro";
import { z } from "zod";
import { createClient } from "@/lib/supabase";

export const prerender = false;

const completeSessionSchema = z.object({
  practice_set_id: z.uuid(),
  score: z.number().int().min(0),
  wrong_count: z.number().int().min(0),
  duration_seconds: z.number().int().min(1).max(3600),
});

function jsonResponse(body: unknown, status: number) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function methodNotAllowed() {
  return jsonResponse({ error: "Method not allowed" }, 405);
}

export const GET = methodNotAllowed;
export const PUT = methodNotAllowed;
export const PATCH = methodNotAllowed;
export const DELETE = methodNotAllowed;

export const POST: APIRoute = async (context) => {
  const supabase = createClient(context.request.headers, context.cookies);
  if (!supabase) {
    return jsonResponse({ error: "Service unavailable" }, 503);
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return jsonResponse({ error: "Unauthorized" }, 401);
  }

  let body: unknown;
  try {
    body = await context.request.json();
  } catch {
    return jsonResponse({ error: "Invalid request body" }, 400);
  }

  const parsed = completeSessionSchema.safeParse(body);
  if (!parsed.success) {
    return jsonResponse({ error: "Invalid request" }, 400);
  }

  const { practice_set_id, score, wrong_count, duration_seconds } = parsed.data;

  const { data: session, error } = await supabase
    .from("practice_sessions")
    .insert({
      child_id: user.id,
      practice_set_id,
      score,
      wrong_count,
      duration_seconds,
    })
    .select("score, duration_seconds, completed_at")
    .single();

  if (error) {
    return jsonResponse({ error: "Could not save session" }, 500);
  }

  return jsonResponse({ ok: true, session }, 200);
};
