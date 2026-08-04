import type { PracticeProblemDTO } from "@/types";

/** Problems belonging to one practice set — used at session start to avoid cross-set pools. */
export function problemsForSet(
  problems: readonly PracticeProblemDTO[],
  setId: string,
): PracticeProblemDTO[] {
  return problems.filter((problem) => problem.practice_set_id === setId);
}
