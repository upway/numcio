import { describe, expect, it } from "vitest";

import { problemsForSet } from "@/lib/practice/problems-for-set";
import type { PracticeProblemDTO } from "@/types";

const WARM_UP = "a0000000-0000-4000-8000-000000000001";
const PRACTICE = "a0000000-0000-4000-8000-000000000002";

function problem(setId: string, a: number, b: number, id = `${setId}-${a}-${b}`): PracticeProblemDTO {
  return { id, practice_set_id: setId, operand_a: a, operand_b: b };
}

describe("problemsForSet", () => {
  const catalog = [
    problem(WARM_UP, 1, 2),
    problem(WARM_UP, 9, 9),
    problem(PRACTICE, 11, 9),
    problem(PRACTICE, 20, 15),
    problem(PRACTICE, 8, 8),
  ];

  it("keeps only rows for the chosen set id", () => {
    const pool = problemsForSet(catalog, PRACTICE);
    expect(pool).toHaveLength(3);
    expect(pool.every((row) => row.practice_set_id === PRACTICE)).toBe(true);
  });

  it("excludes Warm-up rows when starting Practice", () => {
    const pool = problemsForSet(catalog, PRACTICE);
    expect(pool.some((row) => row.operand_a > 10 || row.operand_b > 10)).toBe(true);
    expect(pool.every((row) => row.operand_a <= 20 && row.operand_b <= 20)).toBe(true);
  });

  it("returns empty when the set has no problems", () => {
    expect(problemsForSet(catalog, "missing-set")).toEqual([]);
  });
});
