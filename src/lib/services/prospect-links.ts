import "server-only";
import { randomBytes } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { SavedRow } from "@/lib/saved-case";
import { saveResult } from "./results";

export interface ProspectLink {
  id: string;
  path: string;
  recipient: string | null;
  active: boolean;
  created_at: string;
  created_by: string | null;
}

const COLUMNS = "id, token, recipient, active, created_at, author:app_users(full_name, email)";
type Row = {
  id: string;
  token: string;
  recipient: string | null;
  active: boolean;
  created_at: string;
  author: { full_name: string | null; email: string } | { full_name: string | null; email: string }[] | null;
};

const toLink = ({ token, author, ...row }: Row): ProspectLink => {
  const a = Array.isArray(author) ? author[0] : author;
  return { ...row, path: `/p/${token}`, created_by: a?.full_name || a?.email || null };
};

const explain = (e: { code?: string; message: string }) =>
  e.code === "42P01" || e.code === "PGRST205"
    ? "Prospect links aren't set up yet: run supabase/prospect-links.sql in the Supabase SQL editor once."
    : e.message;

export async function listLinks(db: SupabaseClient, sessionId: string) {
  const { data, error } = await db
    .from("prospect_links")
    .select(COLUMNS)
    .eq("session_id", sessionId)
    .order("created_at", { ascending: false });
  return error ? { error: explain(error) } : { links: (data as unknown as Row[]).map(toLink) };
}

/** Saves the calculator's numbers as they are now and makes a private link to them. */
export async function createLink(db: SupabaseClient, sessionId: string, userId: string, recipient: string | null) {
  // Before saving anything: is the table there?
  const ready = await db.from("prospect_links").select("id").limit(1);
  if (ready.error) return { error: explain(ready.error) };

  const saved = await saveResult(db, sessionId, true);
  if (!saved) return { error: "Session not found." };
  if ("error" in saved) return { error: saved.error };
  if (saved.outputs.annualValue <= 0)
    return { error: "There are no savings to show yet. Fill in the staff numbers first." };

  const { data, error } = await db
    .from("prospect_links")
    .insert({
      // 256 random bits: the link is the only key, so it must be impossible to guess.
      token: randomBytes(32).toString("base64url"),
      session_id: sessionId,
      result_id: saved.resultId,
      recipient,
      created_by: userId,
    })
    .select(COLUMNS)
    .single();
  return error ? { error: explain(error) } : { link: toLink(data as unknown as Row) };
}

export async function setLinkActive(db: SupabaseClient, sessionId: string, linkId: string, active: boolean) {
  const { data, error } = await db
    .from("prospect_links")
    .update({ active })
    .eq("id", linkId)
    .eq("session_id", sessionId)
    .select(COLUMNS)
    .maybeSingle();
  if (error) return { error: explain(error) };
  return data ? { link: toLink(data as unknown as Row) } : { error: "Link not found." };
}

/** What a prospect's link opens, or null when the link is unknown or switched off. */
export async function openLink(db: SupabaseClient, token: string): Promise<SavedRow | null> {
  if (!/^[\w-]{40,64}$/.test(token)) return null;
  const { data, error } = await db
    .from("prospect_links")
    .select("result:calculator_results(inputs, settings, outputs, computed_at)")
    .eq("token", token)
    .eq("active", true)
    .maybeSingle();
  if (error) throw new Error(`Could not open the prospect link: ${error.message}`);
  const result = data?.result as unknown as SavedRow | SavedRow[] | null | undefined;
  return (Array.isArray(result) ? result[0] : result) ?? null;
}
