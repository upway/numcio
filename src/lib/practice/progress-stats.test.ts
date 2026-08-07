import { describe, expect, it } from "vitest";

import { PROGRESS_SET_TITLE_FALLBACK } from "@/lib/practice/list-child-sessions";
import {
  computeBestTrip,
  computeProgressMissionStats,
  computeSameTierTrend,
  computeTierBests,
  pickProgressPraise,
  PROGRESS_PRAISE_EFFORT,
  PROGRESS_PRAISE_MOSTLY_GOOD,
  PROGRESS_PRAISE_UP_TREND,
  PROGRESS_STATS_FETCH_CAP,
  PROGRESS_TIER_TITLES,
  type ProgressStatsSession,
} from "@/lib/practice/progress-stats";

function session(overrides: Partial<ProgressStatsSession> = {}): ProgressStatsSession {
  return {
    score: 5,
    completed_at: "2026-08-07T12:00:00.000Z",
    practice_set_title: "Warm-up",
    wrong_count: 1,
    ...overrides,
  };
}

describe("PROGRESS_STATS_FETCH_CAP", () => {
  it("is high enough for MVP all-time bests beyond the card list", () => {
    expect(PROGRESS_STATS_FETCH_CAP).toBeGreaterThanOrEqual(50);
  });
});

describe("PROGRESS_TIER_TITLES", () => {
  it("matches seed Warm-up / Practice / Challenge labels", () => {
    expect(PROGRESS_TIER_TITLES).toEqual(["Warm-up", "Practice", "Challenge"]);
  });
});

describe("computeBestTrip", () => {
  it("returns null for an empty list", () => {
    expect(computeBestTrip([])).toBeNull();
  });

  it("picks the max score and its set title", () => {
    const best = computeBestTrip([
      session({ score: 4, practice_set_title: "Warm-up", completed_at: "2026-08-07T12:00:00.000Z" }),
      session({ score: 12, practice_set_title: "Practice", completed_at: "2026-08-06T12:00:00.000Z" }),
      session({ score: 8, practice_set_title: "Challenge", completed_at: "2026-08-05T12:00:00.000Z" }),
    ]);

    expect(best).toEqual({ score: 12, practice_set_title: "Practice" });
  });

  it("prefers the most recent trip on a score tie (newest-first)", () => {
    const best = computeBestTrip([
      session({ score: 10, practice_set_title: "Warm-up", completed_at: "2026-08-07T12:00:00.000Z" }),
      session({ score: 10, practice_set_title: "Challenge", completed_at: "2026-08-01T12:00:00.000Z" }),
    ]);

    expect(best).toEqual({ score: 10, practice_set_title: "Warm-up" });
  });

  it("falls back to Practice when set title is blank", () => {
    const best = computeBestTrip([session({ score: 3, practice_set_title: "   " })]);
    expect(best?.practice_set_title).toBe(PROGRESS_SET_TITLE_FALLBACK);
  });
});

describe("computeTierBests", () => {
  it("returns null scores for tiers never flown", () => {
    expect(computeTierBests([])).toEqual([
      { title: "Warm-up", score: null },
      { title: "Practice", score: null },
      { title: "Challenge", score: null },
    ]);
  });

  it("takes the max score per known tier title", () => {
    const tiers = computeTierBests([
      session({ score: 4, practice_set_title: "Warm-up" }),
      session({ score: 9, practice_set_title: "Warm-up" }),
      session({ score: 6, practice_set_title: "Challenge" }),
    ]);

    expect(tiers).toEqual([
      { title: "Warm-up", score: 9 },
      { title: "Practice", score: null },
      { title: "Challenge", score: 6 },
    ]);
  });

  it("ignores non-seed titles for tier slots", () => {
    const tiers = computeTierBests([session({ score: 99, practice_set_title: "Mystery Set" })]);
    expect(tiers.every((t) => t.score === null)).toBe(true);
  });
});

describe("computeSameTierTrend", () => {
  it("does not fire with fewer than two sessions", () => {
    expect(computeSameTierTrend([session({ score: 5 })])).toEqual({
      improved: false,
      setTitle: null,
    });
  });

  it("fires when newest same-tier score is at least previous + 1", () => {
    expect(
      computeSameTierTrend([
        session({ score: 8, practice_set_title: "Warm-up", completed_at: "2026-08-07T12:00:00.000Z" }),
        session({ score: 7, practice_set_title: "Warm-up", completed_at: "2026-08-06T12:00:00.000Z" }),
      ]),
    ).toEqual({ improved: true, setTitle: "Warm-up" });
  });

  it("does not fire on flat or down same-tier scores", () => {
    expect(
      computeSameTierTrend([
        session({ score: 7, practice_set_title: "Practice" }),
        session({ score: 7, practice_set_title: "Practice" }),
      ]),
    ).toEqual({ improved: false, setTitle: null });

    expect(
      computeSameTierTrend([
        session({ score: 5, practice_set_title: "Practice" }),
        session({ score: 8, practice_set_title: "Practice" }),
      ]),
    ).toEqual({ improved: false, setTitle: null });
  });

  it("compares against the immediately previous same-tier trip, skipping other tiers", () => {
    expect(
      computeSameTierTrend([
        session({ score: 10, practice_set_title: "Warm-up", completed_at: "2026-08-07T12:00:00.000Z" }),
        session({ score: 99, practice_set_title: "Challenge", completed_at: "2026-08-06T12:00:00.000Z" }),
        session({ score: 6, practice_set_title: "Warm-up", completed_at: "2026-08-05T12:00:00.000Z" }),
      ]),
    ).toEqual({ improved: true, setTitle: "Warm-up" });
  });

  it("does not false-fire when mixed tiers appear in the last five without a same-tier pair", () => {
    expect(
      computeSameTierTrend([
        session({ score: 12, practice_set_title: "Challenge" }),
        session({ score: 3, practice_set_title: "Warm-up" }),
        session({ score: 4, practice_set_title: "Practice" }),
        session({ score: 5, practice_set_title: "Warm-up" }),
        session({ score: 2, practice_set_title: "Practice" }),
      ]),
    ).toEqual({ improved: false, setTitle: null });
  });
});

describe("pickProgressPraise", () => {
  it("returns null for zero sessions", () => {
    expect(pickProgressPraise([])).toBeNull();
  });

  it("prioritizes up-trend over mostly-good", () => {
    const sessions = [
      session({ score: 10, wrong_count: 0, practice_set_title: "Warm-up" }),
      session({ score: 5, wrong_count: 0, practice_set_title: "Warm-up" }),
    ];
    expect(pickProgressPraise(sessions)).toBe(PROGRESS_PRAISE_UP_TREND);
  });

  it("uses mostly-good when newest has zero misses and score >= 1", () => {
    expect(pickProgressPraise([session({ score: 4, wrong_count: 0 })])).toBe(PROGRESS_PRAISE_MOSTLY_GOOD);
  });

  it("uses mostly-good when score is at least 2× misses", () => {
    expect(pickProgressPraise([session({ score: 6, wrong_count: 3 })])).toBe(PROGRESS_PRAISE_MOSTLY_GOOD);
  });

  it("falls back to effort on high misses (never shame)", () => {
    expect(pickProgressPraise([session({ score: 2, wrong_count: 10 })])).toBe(PROGRESS_PRAISE_EFFORT);
  });

  it("skips mostly-good when wrong_count is null and uses effort", () => {
    expect(pickProgressPraise([session({ score: 12, wrong_count: null })])).toBe(PROGRESS_PRAISE_EFFORT);
  });

  it("still prefers up-trend when wrong_count is null", () => {
    const sessions = [
      session({ score: 9, wrong_count: null, practice_set_title: "Practice" }),
      session({ score: 4, wrong_count: null, practice_set_title: "Practice" }),
    ];
    expect(pickProgressPraise(sessions)).toBe(PROGRESS_PRAISE_UP_TREND);
  });
});

describe("computeProgressMissionStats", () => {
  it("composes best trip, tier gaps, trend, and praise", () => {
    const stats = computeProgressMissionStats([
      session({ score: 8, wrong_count: 1, practice_set_title: "Warm-up", completed_at: "2026-08-07T12:00:00.000Z" }),
      session({ score: 5, wrong_count: 2, practice_set_title: "Warm-up", completed_at: "2026-08-06T12:00:00.000Z" }),
      session({ score: 3, wrong_count: 0, practice_set_title: "Challenge", completed_at: "2026-08-05T12:00:00.000Z" }),
    ]);

    expect(stats.bestTrip).toEqual({ score: 8, practice_set_title: "Warm-up" });
    expect(stats.tierBests).toEqual([
      { title: "Warm-up", score: 8 },
      { title: "Practice", score: null },
      { title: "Challenge", score: 3 },
    ]);
    expect(stats.trend).toEqual({ improved: true, setTitle: "Warm-up" });
    expect(stats.praise).toBe(PROGRESS_PRAISE_UP_TREND);
  });
});
