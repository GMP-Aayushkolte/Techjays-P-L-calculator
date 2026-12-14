import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

export interface AppUser {
  id: string; // app_users.id: what lookups.created_by and the calculator functions expect
  email: string;
  full_name: string | null;
  role: "ae" | "admin";
}

// The app is open (no sign-in), so every lookup and edit is recorded against one shared user.
const GUEST_EMAIL = "guest@p-l-calculator.app";
const GUEST_NAME = "Guest";

let cached: AppUser | null = null;

/** The shared guest row in app_users, created on first use. It has admin rights so Settings stays usable. */
export async function getAppUser(supabase: SupabaseClient): Promise<AppUser> {
  if (cached) return cached;
  const { data, error } = await supabase
    .from("app_users")
    .upsert({ email: GUEST_EMAIL, full_name: GUEST_NAME, role: "admin" }, { onConflict: "email" })
    .select("id, email, full_name, role")
    .single();
  if (error || !data) throw new Error(`Could not load the guest user: ${error?.message ?? "no row"}`);
  cached = data as AppUser;
  return cached;
}
