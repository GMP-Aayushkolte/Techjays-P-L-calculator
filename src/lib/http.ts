import "server-only";
import { NextResponse } from "next/server";
import { createClient } from "./supabase/server";
import { getAppUser, type AppUser } from "./app-user";
import type { SupabaseClient } from "@supabase/supabase-js";

export const json = (body: unknown, status = 200) => NextResponse.json(body, { status });

/** Signed-in Supabase client + app_users row, or a 401 response. */
export async function requireUser(): Promise<
  { supabase: SupabaseClient; user: AppUser; error?: never } | { error: NextResponse; supabase?: never; user?: never }
> {
  const supabase = await createClient();
  const user = await getAppUser(supabase);
  if (!user) return { error: json({ error: "Sign in first." }, 401) };
  return { supabase, user };
}
