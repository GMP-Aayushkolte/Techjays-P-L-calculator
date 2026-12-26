import "server-only";
import { NextResponse } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { guestUser, type AppUser } from "./app-user";
import { createAdminClient } from "./supabase/admin";

const UUID = /^[0-9a-f-]{36}$/i;
export const isUuid = (v: unknown): v is string => typeof v === "string" && UUID.test(v);

export const json = (body: unknown, status = 200) => NextResponse.json(body, { status });

/** The JSON body of a request, or an empty object when there is none. */
export const readBody = async <T extends object>(req: Request): Promise<Partial<T>> =>
  ((await req.json().catch(() => null)) as T | null) ?? {};

/** Where links in emails point. SITE_URL is fixed at build time: never an address taken from the request in production. */
export const siteUrl = (req: Request) => process.env.SITE_URL || new URL(req.url).origin;

type Refused = { error: NextResponse };
type Server = { supabase: SupabaseClient; user: AppUser; error?: never };

/** Server Supabase client + the user that changes are recorded against; a 500 if the server isn't configured. */
export async function openServer(): Promise<Server | Refused> {
  try {
    return { supabase: createAdminClient(), user: await guestUser() };
  } catch (e) {
    const message = (e as Error).message;
    return { error: json({ status: "error", error: message, message }, 500) };
  }
}

export type SessionContext = { params: Promise<{ id: string }> };

/** For /api/sessions/[id]/…: openServer, plus the session id from the address. */
export async function openSession({ params }: SessionContext): Promise<(Server & { id: string }) | Refused> {
  const { id } = await params;
  if (!isUuid(id)) return { error: json({ error: "Bad session id." }, 400) };
  const server = await openServer();
  return server.error ? server : { ...server, id };
}
