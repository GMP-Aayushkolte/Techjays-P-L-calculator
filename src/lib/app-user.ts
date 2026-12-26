import "server-only";
import { createAdminClient } from "./supabase/admin";
import { GUEST_EMAIL } from "./supabase/rows";

export interface AppUser {
  id: string; // app_users.id: what lookups.created_by and the calculator functions expect
}

let cached: AppUser | null = null;

/**
 * The app is open (no sign-in), so every lookup, edit and link is recorded against one shared app_users row,
 * created on first use. The live site's older version shares this row and needs its admin role.
 */
export async function guestUser(): Promise<AppUser> {
  if (cached) return cached;
  const { data, error } = await createAdminClient()
    .from("app_users")
    .upsert({ email: GUEST_EMAIL, full_name: "Guest", role: "admin" }, { onConflict: "email" })
    .select("id")
    .single();
  if (error) throw new Error(`Could not load the guest user: ${error.message}`);
  cached = data as AppUser;
  return cached;
}
