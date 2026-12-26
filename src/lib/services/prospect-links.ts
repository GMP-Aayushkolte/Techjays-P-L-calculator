import "server-only";
import { randomBytes } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { cleanEdits, type ProspectEdits } from "@/lib/prospect-case";
import { failedPart } from "@/lib/fixed-code";
import { openSavedCase, type SavedRow } from "@/lib/saved-case";
import { cleanEmail, prospectEmail } from "@/lib/share-text";
import { emailIsDemo, sendEmail } from "./email";
import { saveResult } from "./results";

export interface ProspectLink {
  id: string;
  path: string;
  recipient: string | null;
  active: boolean;
  created_at: string;
  /** When the prospect last changed a number, or null. */
  edited_at: string | null;
  created_by: string | null;
}

const COLUMNS = "id, token, recipient, active, created_at, edited_at, author:app_users(full_name, email)";
type Row = {
  id: string;
  token: string;
  recipient: string | null;
  active: boolean;
  created_at: string;
  edited_at: string | null;
  author: { full_name: string | null; email: string } | { full_name: string | null; email: string }[] | null;
};

const toLink = ({ token, author, ...row }: Row): ProspectLink => {
  const a = Array.isArray(author) ? author[0] : author;
  return { ...row, path: `/p/${token}`, created_by: a?.full_name || a?.email || null };
};

const explain = (e: { code?: string; message: string }) =>
  ["42P01", "42703", "PGRST205", "PGRST204"].includes(e.code ?? "")
    ? "Prospect links aren't set up yet: run supabase/prospect-links.sql, then supabase/prospect-edits.sql, in the Supabase SQL editor once."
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
  const ready = await db.from("prospect_links").select("id, edited_at").limit(1);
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

/** Links one calculator can email in a day: a brake on mistakes and misuse. */
const EMAILS_PER_DAY = 20;

/** Makes a link and emails it to the prospect. If the email can't be sent, no link is left behind. */
export async function emailLink(
  db: SupabaseClient,
  sessionId: string,
  user: { id: string; email: string; full_name: string | null },
  to: unknown,
  site: string,
) {
  const email = cleanEmail(to);
  if (!email) return { error: "Enter the prospect's email address, such as name@company.com." };
  const { data: today, error } = await db
    .from("prospect_links")
    .select("id")
    .eq("session_id", sessionId)
    .gte("created_at", new Date(Date.now() - 24 * 3_600_000).toISOString())
    .limit(EMAILS_PER_DAY);
  if (error) return { error: explain(error) };
  if (today.length >= EMAILS_PER_DAY)
    return { error: `This company already has ${EMAILS_PER_DAY} new links today. Copy one of those instead.` };

  const made = await createLink(db, sessionId, user.id, email);
  if (!made.link) return made;
  try {
    const { data } = await db
      .from("prospect_links")
      .select("result:calculator_results(inputs, settings, outputs, computed_at)")
      .eq("id", made.link.id)
      .single();
    const result = data?.result as unknown as SavedRow | SavedRow[] | null | undefined;
    const saved = Array.isArray(result) ? result[0] : result;
    const company = saved && openSavedCase(saved)?.company.name;
    const mail = prospectEmail({
      from: user.full_name,
      company: company || "your company",
      url: site + made.link.path,
    });
    if (await emailIsDemo()) {
      const { subject, text } = mail;
      return { ...made, demo: { from: user.email, to: email, subject, text, url: site + made.link.path } };
    }
    await sendEmail({ ...mail, to: email, replyTo: user.email });
    return { ...made, sent: email };
  } catch (e) {
    console.error("Emailing the prospect link failed:", (e as Error).message);
    await db.from("prospect_links").delete().eq("id", made.link.id);
    return { error: `The email couldn't be sent (${failedPart(e)}). Use Copy link instead.` };
  }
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

const isToken = (v: string) => /^[\w-]{40,64}$/.test(v);

/** What a prospect's link opens, or null when the link is unknown or switched off. */
export async function openLink(
  db: SupabaseClient,
  token: string,
): Promise<{ saved: SavedRow; edits: ProspectEdits } | null> {
  if (!isToken(token)) return null;
  const { data, error } = await db
    .from("prospect_links")
    .select("edits, result:calculator_results(inputs, settings, outputs, computed_at)")
    .eq("token", token)
    .eq("active", true)
    .maybeSingle();
  if (error) throw new Error(`Could not open the prospect link: ${error.message}`);
  const result = data?.result as unknown as SavedRow | SavedRow[] | null | undefined;
  const saved = Array.isArray(result) ? result[0] : result;
  return saved ? { saved, edits: cleanEdits(data?.edits) } : null;
}

/** Saves a prospect's changes on their link. False when the link is unknown or switched off. */
export async function saveEdits(db: SupabaseClient, token: string, edits: ProspectEdits): Promise<boolean> {
  if (!isToken(token)) return false;
  const { data, error } = await db
    .from("prospect_links")
    .update({ edits, edited_at: new Date().toISOString() })
    .eq("token", token)
    .eq("active", true)
    .select("id")
    .maybeSingle();
  if (error) throw new Error(`Could not save the prospect's changes: ${error.message}`);
  return !!data;
}
