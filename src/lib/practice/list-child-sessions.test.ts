import { describe, expect, it } from "vitest";

import {
  mapProgressSessions,
  PROGRESS_HISTORY_LIMIT,
  PROGRESS_SET_TITLE_FALLBACK,
  type ProgressSessionRow,
} from "@/lib/practice/list-child-sessions";

function row(overrides: Partial<ProgressSessionRow> & Pick<ProgressSessionRow, "id">): ProgressSessionRow {
  return {
    score: 3,
    completed_at: "2026-08-01T12:00:00.000Z",
    wrong_count: null,
    practice_sets: { title: "Easy Addition" },
    ...overrides,
  };
}

describe("PROGRESS_HISTORY_LIMIT", () => {
  it("is 5", () => {
    expect(PROGRESS_HISTORY_LIMIT).toBe(5);
  });
});

describe("mapProgressSessions", () => {
  it("returns at most 5 sessions when given more than 5 rows", () => {
    const rows = Array.from({ length: 7 }, (_, i) =>
      row({
        id: `session-${i}`,
        completed_at: `2026-08-0${i + 1}T12:00:00.000Z`,
      }),
    );

    const mapped = mapProgressSessions(rows);

    expect(mapped).toHaveLength(5);
    expect(mapped.map((s) => s.id)).toEqual(["session-0", "session-1", "session-2", "session-3", "session-4"]);
  });

  it("maps score, completed_at, practice_set_title, and wrong_count onto the DTO", () => {
    const mapped = mapProgressSessions([
      row({
        id: "abc",
        score: 12,
        completed_at: "2026-08-03T10:00:00.000Z",
        wrong_count: 3,
        practice_sets: { title: "Hard Addition" },
      }),
    ]);

    expect(mapped).toEqual([
      {
        id: "abc",
        score: 12,
        completed_at: "2026-08-03T10:00:00.000Z",
        practice_set_title: "Hard Addition",
        wrong_count: 3,
      },
    ]);
  });

  it("passes through null wrong_count for pre-migration rows", () => {
    const mapped = mapProgressSessions([row({ id: "legacy", wrong_count: null })]);
    expect(mapped[0]?.wrong_count).toBeNull();
  });

  it("falls back to Practice when practice_sets is null", () => {
    const mapped = mapProgressSessions([row({ id: "no-set", practice_sets: null })]);

    expect(mapped[0]?.practice_set_title).toBe(PROGRESS_SET_TITLE_FALLBACK);
  });

  it("falls back to Practice when title is empty or whitespace", () => {
    const emptyTitle = mapProgressSessions([row({ id: "empty", practice_sets: { title: "" } })]);
    expect(emptyTitle[0]?.practice_set_title).toBe(PROGRESS_SET_TITLE_FALLBACK);

    const whitespaceTitle = mapProgressSessions([row({ id: "ws", practice_sets: { title: "   " } })]);
    expect(whitespaceTitle[0]?.practice_set_title).toBe(PROGRESS_SET_TITLE_FALLBACK);
  });

  it("returns an empty array when rows is null or undefined", () => {
    expect(mapProgressSessions(null)).toEqual([]);
    expect(mapProgressSessions(undefined)).toEqual([]);
  });
});
