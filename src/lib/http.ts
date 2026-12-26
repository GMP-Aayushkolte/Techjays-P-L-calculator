import "server-only";
import { NextResponse } from "next/server";
import { createAdminClient } from "./supabase/admin";
import { getStaffUser, type AppUser } from "./app-user";
import type { SupabaseClient } from "@supabase/supabase-js";

const UUID = /^[0-9a-f-]{36}$/i;
export const isUuid = (v: unknown): v is string => typeof v === "string" && UUID.test(v);

export const json = (body: unknown, status = 200) => NextResponse.json(body, { status });

/** Server Supabase client + the signed-in staff member; a 401 if signed out, a 500 if the server isn't configured. */
export async function requireUser(): Promise<
  { supabase: SupabaseClient; user: AppUser; error?: never } | { error: NextResponse; supabase?: never; user?: never }
> {
  try {
    const user = await getStaffUser();
    if (!user) {
      const message = "You're signed out. Reload the page and sign in again.";
      return { error: json({ status: "error", error: message, message }, 401) };
    }
    return { supabase: createAdminClient(), user };
  } catch (e) {
    return { error: json({ error: (e as Error).message }, 500) };
  }
}
