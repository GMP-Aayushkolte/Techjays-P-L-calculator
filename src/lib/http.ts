import "server-only";
import { NextResponse } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getStaffUser, type AppUser } from "./app-user";
import { SIGNED_OUT } from "./staff";
import { createAdminClient } from "./supabase/admin";

const UUID = /^[0-9a-f-]{36}$/i;
export const isUuid = (v: unknown): v is string => typeof v === "string" && UUID.test(v);

export const json = (body: unknown, status = 200) => NextResponse.json(body, { status });

/** The JSON body of a staff request, or an empty object when there is none. */
export const readBody = async <T extends object>(req: Request): Promise<Partial<T>> =>
  ((await req.json().catch(() => null)) as T | null) ?? {};

/** Where links in emails point. SITE_URL is fixed at build time: never an address taken from the request in production. */
export const siteUrl = (req: Request) => process.env.SITE_URL || new URL(req.url).origin;

type Refused = { error: NextResponse };
type Staff = { supabase: SupabaseClient; user: AppUser; error?: never };

/** Server Supabase client + the signed-in staff member; a 401 if signed out, a 500 if the server isn't configured. */
export async function requireUser(): Promise<Staff | Refused> {
  try {
    const user = await getStaffUser();
    if (!user) return { error: json({ status: "error", error: SIGNED_OUT, message: SIGNED_OUT }, 401) };
    return { supabase: createAdminClient(), user };
  } catch (e) {
    return { error: json({ error: (e as Error).message }, 500) };
  }
}

export type SessionContext = { params: Promise<{ id: string }> };

/** For /api/sessions/[id]/…: requireUser, plus the session id from the address. */
export async function requireSession({ params }: SessionContext): Promise<(Staff & { id: string }) | Refused> {
  const { id } = await params;
  if (!isUuid(id)) return { error: json({ error: "Bad session id." }, 400) };
  const auth = await requireUser();
  return auth.error ? auth : { ...auth, id };
}
