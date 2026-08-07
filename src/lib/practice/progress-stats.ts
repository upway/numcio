import type { SupabaseClient } from "@supabase/supabase-js";
import * as Sentry from "@sentry/cloudflare";

import type { Database } from "@/lib/database.types";
import {
  mapProgressSessions,
  PROGRESS_HISTORY_LIMIT,
  PROGRESS_SET_TITLE_FALLBACK,
} from "@/lib/practice/list-child-sessions";
import type { ProgressSessionDTO } from "@/types";

/** Safe cap for MVP aggregate fetch (true bests need more than last-5 cards). */
export const PROGRESS_STATS_FETCH_CAP = 200;

/** Seed titles for Warm-up / Practice / Challenge — never "Level 1–3". */
export const PROGRESS_TIER_TITLES = ["Warm-up", "Practice", "Challenge"] as const;

export type ProgressTierTitle = (typeof PROGRESS_TIER_TITLES)[number];

export const PROGRESS_PRAISE_UP_TREND = "You're getting better — keep flying!";
export const PROGRESS_PRAISE_MOSTLY_GOOD = "You're doing great!";
export const PROGRESS_PRAISE_EFFORT = "You're working hard. Keep practicing!";

/** Minimal fields for badge / praise mappers. Expect newest-first order. */
export interface ProgressStatsSession {
  score: number;
  completed_at: string;
  practice_set_title: string;
  wrong_count: number | null;
}

export interface BestTrip {
  score: number;
  practice_set_title: string;
}

export interface TierBest {
  title: ProgressTierTitle;
  /** Null when the child has not flown this tier — UI shows "Not flown yet". */
  score: number | null;
}

export interface SameTierTrend {
  improved: boolean;
  setTitle: string | null;
}

export interface ProgressMissionStats {
  bestTrip: BestTrip | null;
  tierBests: TierBest[];
  trend: SameTierTrend;
  praise: string | null;
}

/**
 * All-time best trip by score. Ties prefer the most recent (assumes newest-first).
 */
export function computeBestTrip(sessions: readonly ProgressStatsSession[]): BestTrip | null {
  if (sessions.length === 0) return null;

  const best = sessions.reduce((acc, candidate) => (candidate.score > acc.score ? candidate : acc));

  const title = best.practice_set_title.trim();
  return {
    score: best.score,
    practice_set_title: title.length > 0 ? title : PROGRESS_SET_TITLE_FALLBACK,
  };
}

/**
 * Max score per Warm-up / Practice / Challenge. Missing tier → score null.
 */
export function computeTierBests(sessions: readonly ProgressStatsSession[]): TierBest[] {
  const maxByTitle = new Map<string, number>();
  for (const session of sessions) {
    const title = session.practice_set_title.trim();
    if (title.length === 0) continue;
    const prev = maxByTitle.get(title);
    if (prev === undefined || session.score > prev) {
      maxByTitle.set(title, session.score);
    }
  }

  return PROGRESS_TIER_TITLES.map((title) => ({
    title,
    score: maxByTitle.get(title) ?? null,
  }));
}

/**
 * Same-tier up-only trend: newest trip vs immediately previous trip on the same set title.
 * Requires ≥2 same-tier sessions and newest score ≥ previous + 1.
 * Assumes sessions are newest-first.
 */
export function computeSameTierTrend(sessions: readonly ProgressStatsSession[]): SameTierTrend {
  if (sessions.length < 2) {
    return { improved: false, setTitle: null };
  }

  const newest = sessions[0];
  const setTitle = newest.practice_set_title.trim();
  if (setTitle.length === 0) {
    return { improved: false, setTitle: null };
  }

  const previousSameTier = sessions.slice(1).find((s) => s.practice_set_title.trim() === setTitle);
  if (!previousSameTier) {
    return { improved: false, setTitle: null };
  }

  if (newest.score >= previousSameTier.score + 1) {
    return { improved: true, setTitle };
  }

  return { improved: false, setTitle: null };
}

function isMostlyGood(session: ProgressStatsSession): boolean {
  if (session.wrong_count === null) {
    return false;
  }
  const misses = session.wrong_count;
  if (misses === 0 && session.score >= 1) return true;
  return session.score >= 2 * misses;
}

/**
 * One praise line for /progress. Priority: up-trend → mostly-good → effort → null (empty).
 * Never returns shame copy for high misses.
 */
export function pickProgressPraise(
  sessions: readonly ProgressStatsSession[],
  trend: SameTierTrend = computeSameTierTrend(sessions),
): string | null {
  if (sessions.length === 0) return null;

  if (trend.improved) return PROGRESS_PRAISE_UP_TREND;

  const newest = sessions[0];
  if (isMostlyGood(newest)) return PROGRESS_PRAISE_MOSTLY_GOOD;

  return PROGRESS_PRAISE_EFFORT;
}

/** Compose Mission badge inputs + praise from a newest-first session list. */
export function computeProgressMissionStats(sessions: readonly ProgressStatsSession[]): ProgressMissionStats {
  const trend = computeSameTierTrend(sessions);
  return {
    bestTrip: computeBestTrip(sessions),
    tierBests: computeTierBests(sessions),
    trend,
    praise: pickProgressPraise(sessions, trend),
  };
}

export interface ChildProgressLoad {
  /** Last N trips for the card list (PROGRESS_HISTORY_LIMIT). */
  sessions: ProgressSessionDTO[];
  /** Wider history used for all-time / tier aggregates (capped). */
  allSessions: ProgressSessionDTO[];
  stats: ProgressMissionStats;
}

/**
 * Loads a wider own-session history for aggregates, then slices the card list.
 * On query failure, returns empty sessions so /progress can show the empty state.
 */
export async function loadChildProgress(
  supabase: SupabaseClient<Database>,
  childId: string,
): Promise<ChildProgressLoad> {
  const { data, error } = await supabase
    .from("practice_sessions")
    .select("id, score, completed_at, wrong_count, practice_sets(title)")
    .eq("child_id", childId)
    .order("completed_at", { ascending: false })
    .limit(PROGRESS_STATS_FETCH_CAP);

  if (error) {
    Sentry.captureException(error, {
      tags: { context: "load_child_progress" },
      extra: {
        message: error.message,
        code: error.code,
      },
    });
    const empty: ProgressSessionDTO[] = [];
    return {
      sessions: empty,
      allSessions: empty,
      stats: computeProgressMissionStats(empty),
    };
  }

  const allSessions = mapProgressSessions(data, PROGRESS_STATS_FETCH_CAP);
  const sessions = allSessions.slice(0, PROGRESS_HISTORY_LIMIT);

  return {
    sessions,
    allSessions,
    stats: computeProgressMissionStats(allSessions),
  };
}
