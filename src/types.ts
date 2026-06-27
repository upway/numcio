import type { Tables, TablesInsert } from "@/lib/database.types";

export type ChildProfile = Tables<"child_profiles">;
export type ChildProfileInsert = TablesInsert<"child_profiles">;

export type PasswordImage = Tables<"password_images">;
export type Avatar = Tables<"avatars">;

export type PracticeSet = Tables<"practice_sets">;
export type PracticeProblem = Tables<"practice_problems">;

export type PracticeSession = Tables<"practice_sessions">;
export type PracticeSessionInsert = TablesInsert<"practice_sessions">;
