import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createAdminClient } from "./supabase/admin";
import { createAuthClient } from "./supabase/auth";
import { isStaffEmail } from "./staff";

export interface AppUser {
  id: string; // app_users.id: what lookups.created_by and the calculator functions expect
  email: string;
  full_name: string | null;
  role: "ae" | "admin";
}

/**
 * The staff member signed in to this browser, or null. Supabase confirms the session on each request, so
 * removing someone's account locks them out at once. Their app_users row is created on first use, as an AE.
 */
export const getStaffUser = cache(async (): Promise<AppUser | null> => {
  const auth = await createAuthClient();
  const { data } = await auth.auth.getUser();
  const user = data.user;
  if (!user?.email || !user.email_confirmed_at || !isStaffEmail(user.email)) return null;

  const db = createAdminClient();
  const email = user.email.toLowerCase();
  const columns = "id, email, full_name, role";
  const found = await db.from("app_users").select(columns).eq("email", email).maybeSingle();
  if (found.error) throw new Error(`Could not load your user: ${found.error.message}`);
  if (found.data) return found.data as AppUser;

  const name = typeof user.user_metadata?.full_name === "string" ? user.user_metadata.full_name.slice(0, 120) : null;
  // An upsert, so two requests arriving together on the first visit both succeed. Read the row from its
  // answer: React reuses identical reads within a render, so asking again would return the old "no row".
  const { data: created, error } = await db
    .from("app_users")
    .upsert({ email, full_name: name, role: "ae" }, { onConflict: "email" })
    .select(columns)
    .single();
  if (error) throw new Error(`Could not create your user: ${error.message}`);
  return created as AppUser;
});

/** For internal pages: the signed-in staff member, or off to the sign-in page. */
export async function requirePageUser(): Promise<AppUser> {
  const user = await getStaffUser();
  if (!user) redirect("/login");
  return user;
}
