import type { SupabaseClient } from "@supabase/supabase-js";

import { canonicalTriple, deriveInternalPassword, hashPicturePassword, syntheticEmail } from "@/lib/child-auth";
import type { Database } from "@/lib/database.types";

import {
  CHILD_A_AVATAR_ID,
  CHILD_A_PICTURES,
  CHILD_A_USERNAME,
  CHILD_B_AVATAR_ID,
  CHILD_B_PICTURES,
  CHILD_B_USERNAME,
} from "./constants";

type AdminClient = SupabaseClient<Database>;

export interface SeededChild {
  id: string;
  username: string;
}

export interface SeededChildren {
  childA: SeededChild;
  childB: SeededChild;
}

async function deleteChildByUsername(admin: AdminClient, username: string): Promise<void> {
  const { data } = await admin.from("child_profiles").select("id").eq("username", username).maybeSingle();

  if (data?.id) {
    await admin.auth.admin.deleteUser(data.id);
  }
}

async function createChild(
  admin: AdminClient,
  username: string,
  pictures: { fruit_slug: string; animal_slug: string; food_slug: string },
  avatarId: number,
): Promise<SeededChild> {
  const passwordHash = await hashPicturePassword(
    canonicalTriple(pictures.fruit_slug, pictures.animal_slug, pictures.food_slug),
  );

  const { data: userData, error: userError } = await admin.auth.admin.createUser({
    email: syntheticEmail(username),
    password: deriveInternalPassword(username),
    email_confirm: true,
  });

  if (userError) {
    throw new Error(
      `Failed to create auth user "${username}": ${userError.message || JSON.stringify(userError)}`,
    );
  }

  const { user } = userData;

  const { error: profileError } = await admin.from("child_profiles").insert({
    id: user.id,
    username,
    password_hash: passwordHash,
    avatar_id: avatarId,
  });

  if (profileError) {
    await admin.auth.admin.deleteUser(user.id);
    throw new Error(`Failed to create child profile "${username}": ${profileError.message}`);
  }

  return { id: user.id, username };
}

/**
 * Seed two fixture children using the same dual-secret model as production signup.
 * Idempotent: removes existing `testa` / `testb` profiles before insert.
 */
export async function seedTestChildren(admin: AdminClient): Promise<SeededChildren> {
  await deleteChildByUsername(admin, CHILD_A_USERNAME);
  await deleteChildByUsername(admin, CHILD_B_USERNAME);

  const childA = await createChild(admin, CHILD_A_USERNAME, CHILD_A_PICTURES, CHILD_A_AVATAR_ID);
  const childB = await createChild(admin, CHILD_B_USERNAME, CHILD_B_PICTURES, CHILD_B_AVATAR_ID);

  return { childA, childB };
}
