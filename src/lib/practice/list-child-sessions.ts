import type { SupabaseClient } from "@supabase/supabase-js";
import * as Sentry from "@sentry/cloudflare";

import type { Database } from "@/lib/database.types";
import type { ProgressSessionDTO } from "@/types";

/** Max trips shown on the child progress page. */
export const PROGRESS_HISTORY_LIMIT = 5;

/** Kid-readable placeholder when set title is missing. */
export const PROGRESS_SET_TITLE_FALLBACK = "Practice";

/** Raw row shape from practice_sessions + practice_sets(title) embed. */
export interface ProgressSessionRow {
  id: string;
  score: number;
  completed_at: string;
  wrong_count: number | null;
  practice_sets: { title: string } | null;
}

/**
 * Maps query rows to ProgressSessionDTO[].
 * Enforces the history limit and a safe title fallback (no crash on null embed).
 * Accepts null/undefined rows so callers can pass Supabase `data` directly.
 */
export function mapProgressSessions(
  rows: ProgressSessionRow[] | null | undefined,
  limit: number = PROGRESS_HISTORY_LIMIT,
): ProgressSessionDTO[] {
  return (rows ?? []).slice(0, limit).map((row) => {
    const title = row.practice_sets?.title.trim() ?? "";
    return {
      id: row.id,
      score: row.score,
      completed_at: row.completed_at,
      practice_set_title: title.length > 0 ? title : PROGRESS_SET_TITLE_FALLBACK,
      wrong_count: row.wrong_count ?? null,
    };
  });
}

/**
 * Loads the child's most recent practice sessions with set titles.
 * On query failure, returns [] so the progress page can show the empty state.
 */
export async function listChildSessions(
  supabase: SupabaseClient<Database>,
  childId: string,
): Promise<ProgressSessionDTO[]> {
  const { data, error } = await supabase
    .from("practice_sessions")
    .select("id, score, completed_at, wrong_count, practice_sets(title)")
    .eq("child_id", childId)
    .order("completed_at", { ascending: false })
    .limit(PROGRESS_HISTORY_LIMIT);

  if (error) {
    Sentry.captureException(error, {
      tags: { context: "list_child_sessions" },
      extra: {
        message: error.message,
        code: error.code,
      },
    });
    return [];
  }

  return mapProgressSessions(data);
}
