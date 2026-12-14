import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

export interface AppUser {
  id: string; // app_users.id: what lookups.created_by and the calculator functions expect
  email: string;
  full_name: string | null;
  role: "ae" | "admin";
}

/**
 * The schema keeps AEs in app_users (not auth.users). Find the row for the
 * signed-in Supabase Auth user by email, creating it on first sign-in.
 * New rows always get role 'ae'; promote admins in SQL (see README).
 */
export async function getAppUser(supabase: SupabaseClient): Promise<AppUser | null> {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user?.email) return null;

  const { data: existing } = await supabase
    .from("app_users")
    .select("id, email, full_name, role")
    .eq("email", user.email)
    .maybeSingle();
  if (existing) return existing as AppUser;

  const fullName = (user.user_metadata?.full_name as string | undefined) ?? null;
  const { data: created, error } = await supabase
    .from("app_users")
    .insert({ email: user.email, full_name: fullName })
    .select("id, email, full_name, role")
    .single();
  if (error) {
    // Another request may have created it at the same moment.
    const { data } = await supabase.from("app_users").select("id, email, full_name, role").eq("email", user.email).single();
    return (data as AppUser) ?? null;
  }
  return created as AppUser;
}
