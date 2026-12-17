import "server-only";
import { NextResponse } from "next/server";
import { createAdminClient } from "./supabase/admin";
import { getAppUser, type AppUser } from "./app-user";
import type { SupabaseClient } from "@supabase/supabase-js";

const UUID = /^[0-9a-f-]{36}$/i;
export const isUuid = (v: unknown): v is string => typeof v === "string" && UUID.test(v);

export const json = (body: unknown, status = 200) => NextResponse.json(body, { status });

/** Server Supabase client + the shared guest user, or a 500 response if the server isn't configured. */
export async function requireUser(): Promise<
  { supabase: SupabaseClient; user: AppUser; error?: never } | { error: NextResponse; supabase?: never; user?: never }
> {
  try {
    const supabase = createAdminClient();
    const user = await getAppUser(supabase);
    return { supabase, user };
  } catch (e) {
    return { error: json({ error: (e as Error).message }, 500) };
  }
}
