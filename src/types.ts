import type { Tables, TablesInsert } from "@/lib/database.types";

export type ChildProfile = Tables<"child_profiles">;
export type ChildProfileInsert = TablesInsert<"child_profiles">;

export type PasswordImage = Tables<"password_images">;
export type Avatar = Tables<"avatars">;

export type PracticeSet = Tables<"practice_sets">;
export type PracticeProblem = Tables<"practice_problems">;

export type PracticeSession = Tables<"practice_sessions">;
export type PracticeSessionInsert = TablesInsert<"practice_sessions">;

export interface PracticeProblemDTO {
  id: string;
  practice_set_id: string;
  operand_a: number;
  operand_b: number;
}

export interface PracticeSetDTO {
  id: string;
  slug: string;
  title: string;
  max_operand: number;
}

export interface LastSessionDTO {
  score: number;
  duration_seconds: number;
  completed_at: string;
}

/** Read model for the child progress page (last N trips). Distinct from LastSessionDTO. */
export interface ProgressSessionDTO {
  id: string;
  score: number;
  completed_at: string;
  practice_set_title: string;
  /** Null on pre-migration rows; UI hides good/misses when absent. */
  wrong_count: number | null;
}
