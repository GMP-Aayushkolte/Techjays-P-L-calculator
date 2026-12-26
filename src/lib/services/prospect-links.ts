import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { failedPart } from "@/lib/failed-part";
import { isToken, newToken } from "@/lib/link-token";
import { cleanEdits, type ProspectEdits } from "@/lib/prospect-case";
import type { SavedRow } from "@/lib/saved-case";
import { cleanEmail, prospectEmail, type DemoEmail } from "@/lib/share-text";
import { authorName, isMissingColumn, isMissingTable, one, type Author, type Joined } from "@/lib/supabase/rows";
import { sendOrDemo } from "./email";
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
type Row = Omit<ProspectLink, "path" | "created_by"> & { token: string; author: Joined<Author> };

const toLink = ({ token, author, ...row }: Row): ProspectLink => ({
  ...row,
  path: `/p/${token}`,
  created_by: authorName(author),
});

type Problem = { error: string };

const explain = (e: { code?: string; message: string }): Problem => ({
  error:
    isMissingTable(e) || isMissingColumn(e)
      ? "Prospect links aren't set up yet: run supabase/prospect-links.sql, then supabase/prospect-edits.sql, in the Supabase SQL editor once."
      : e.message,
});

export async function listLinks(db: SupabaseClient, sessionId: string): Promise<{ links: ProspectLink[] } | Problem> {
  const { data, error } = await db
    .from("prospect_links")
    .select(COLUMNS)
    .eq("session_id", sessionId)
    .order("created_at", { ascending: false });
  return error ? explain(error) : { links: (data as unknown as Row[]).map(toLink) };
}

/** Saves the calculator's numbers as they are now and makes a private link to them. */
async function makeLink(
  db: SupabaseClient,
  sessionId: string,
  userId: string,
  recipient: string | null,
): Promise<{ link: ProspectLink; company: string } | Problem> {
  // Before saving anything: is the table there?
  const ready = await db.from("prospect_links").select("id, edited_at").limit(1);
  if (ready.error) return explain(ready.error);

  const saved = await saveResult(db, sessionId, true);
  if ("error" in saved) return saved;
  if (saved.outputs.costSavings <= 0)
    return { error: "There are no savings to show yet. Fill in the staff numbers first." };

  const { data, error } = await db
    .from("prospect_links")
    .insert({ token: newToken(), session_id: sessionId, result_id: saved.resultId, recipient, created_by: userId })
    .select(COLUMNS)
    .single();
  return error ? explain(error) : { link: toLink(data as unknown as Row), company: saved.company };
}

/** A new link for the AE to pass on themselves. */
export async function createLink(
  db: SupabaseClient,
  sessionId: string,
  userId: string,
  recipient: string | null,
): Promise<{ link: ProspectLink } | Problem> {
  const made = await makeLink(db, sessionId, userId, recipient);
  return "error" in made ? made : { link: made.link };
}

/** Links one calculator can email in a day: a brake on mistakes and misuse. */
const EMAILS_PER_DAY = 20;

/** Makes a link and emails it to the prospect. If the email can't be sent, no link is left behind. */
export async function emailLink(
  db: SupabaseClient,
  sessionId: string,
  user: Author & { id: string },
  to: unknown,
  site: string,
): Promise<{ link: ProspectLink; sent?: string; demo?: DemoEmail } | Problem> {
  const email = cleanEmail(to);
  if (!email) return { error: "Enter the prospect's email address, such as name@company.com." };
  const { data: today, error } = await db
    .from("prospect_links")
    .select("id")
    .eq("session_id", sessionId)
    .gte("created_at", new Date(Date.now() - 24 * 3_600_000).toISOString())
    .limit(EMAILS_PER_DAY);
  if (error) return explain(error);
  if (today.length >= EMAILS_PER_DAY)
    return { error: `This company already has ${EMAILS_PER_DAY} new links today. Copy one of those instead.` };

  const made = await makeLink(db, sessionId, user.id, email);
  if ("error" in made) return made;
  const { link, company } = made;
  const url = site + link.path;
  try {
    const mail = prospectEmail({ from: user.full_name, company, url });
    const demo = await sendOrDemo({ ...mail, to: email, replyTo: user.email }, url);
    return demo ? { link, demo } : { link, sent: email };
  } catch (e) {
    console.error("Emailing the prospect link failed:", (e as Error).message);
    await db.from("prospect_links").delete().eq("id", link.id);
    return { error: `The email couldn't be sent (${failedPart(e)}). Use Copy link instead.` };
  }
}

export async function setLinkActive(
  db: SupabaseClient,
  sessionId: string,
  linkId: string,
  active: boolean,
): Promise<{ link: ProspectLink } | Problem> {
  const { data, error } = await db
    .from("prospect_links")
    .update({ active })
    .eq("id", linkId)
    .eq("session_id", sessionId)
    .select(COLUMNS)
    .maybeSingle();
  if (error) return explain(error);
  return data ? { link: toLink(data as unknown as Row) } : { error: "Link not found." };
}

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
  const saved = one(data?.result as unknown as Joined<SavedRow>);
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
