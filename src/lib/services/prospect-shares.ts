import "server-only";
import { randomBytes } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { failedPart } from "@/lib/fixed-code";
import { cleanEdits, type ProspectEdits } from "@/lib/prospect-case";
import { openSavedCase, type SavedRow } from "@/lib/saved-case";
import { cleanEmail, cleanName, shareEmail } from "@/lib/share-text";
import type { DemoEmailData } from "@/components/ui/demo-email";
import { emailIsDemo, sendEmail } from "./email";

// Anyone with a link can send, so sending is capped: per prospect link, and for everyone together (which also
// leaves room for sign-in codes in the email service's daily quota).
const DAY_MS = 24 * 3_600_000;
const PER_LINK = { email: 10, link: 30 };
const EMAILS_PER_DAY = 60;
const SAME_PERSON_MS = 10 * 60_000;

const isToken = (v: string) => /^[\w-]{40,64}$/.test(v);
const one = <T>(v: T | T[] | null | undefined): T | null => (Array.isArray(v) ? v[0] : v) ?? null;

const LINK =
  "id, active, edits, author:app_users(email), result:calculator_results(inputs, settings, outputs, computed_at)";
type LinkRow = {
  id: string;
  active: boolean;
  edits: unknown;
  author: { email: string } | { email: string }[] | null;
  result: SavedRow | SavedRow[] | null;
};

interface Source {
  linkId: string;
  /** The share this page came from, or null on the prospect's own link. */
  shareId: string | null;
  sender: string | null;
  saved: SavedRow;
  edits: ProspectEdits;
  contact: string | null;
}

/** The prospect link or shared summary behind a token, or null when it is unknown or switched off. */
async function findSource(db: SupabaseClient, token: string): Promise<Source | null> {
  if (!isToken(token)) return null;
  const direct = await db.from("prospect_links").select(LINK).eq("token", token).maybeSingle();
  if (direct.error) throw new Error(`Could not open the link: ${direct.error.message}`);
  if (direct.data) return toSource(direct.data as unknown as LinkRow, null);
  return openShareSource(db, token);
}

async function openShareSource(db: SupabaseClient, token: string): Promise<Source | null> {
  if (!isToken(token)) return null;
  const { data, error } = await db
    .from("prospect_shares")
    .select(`id, sender, edits, link:prospect_links(${LINK})`)
    .eq("token", token)
    .maybeSingle();
  if (error) throw new Error(`Could not open the shared summary: ${error.message}`);
  const share = data as unknown as { id: string; sender: string; edits: unknown; link: LinkRow | LinkRow[] } | null;
  const link = one(share?.link);
  return share && link ? toSource(link, share) : null;
}

function toSource(link: LinkRow, share: { id: string; sender: string; edits: unknown } | null): Source | null {
  const saved = one(link.result);
  if (!link.active || !saved) return null;
  return {
    linkId: link.id,
    shareId: share?.id ?? null,
    sender: share?.sender ?? null,
    saved,
    edits: cleanEdits((share ?? link).edits),
    contact: one(link.author)?.email ?? null,
  };
}

/** What a shared summary shows, or null when it is unknown or switched off. */
export const openShare = (db: SupabaseClient, token: string) => openShareSource(db, token);

type Made = { url: string; demo?: DemoEmailData } | { error: string; status: number };

/** Shares the CXO summary as it is now: by email, or as a new link of its own so its opens can be told apart. */
export async function makeShare(
  db: SupabaseClient,
  token: string,
  input: { kind?: unknown; sender?: unknown; to?: unknown },
  site: string,
): Promise<Made> {
  const kind = input.kind === "email" ? "email" : "link";
  const sender = cleanName(input.sender);
  if (!sender) return { error: "Enter your name, using letters only.", status: 400 };
  const to = kind === "email" ? cleanEmail(input.to) : cleanName(input.to) || cleanEmail(input.to);
  if (kind === "email" && !to) return { error: "Enter one valid email address.", status: 400 };

  const source = await findSource(db, token);
  if (!source) return { error: "This link has been switched off.", status: 404 };
  const saved = openSavedCase(source.saved);
  if (!saved) return { error: "This link has been switched off.", status: 404 };

  // Saved first, then counted: several requests sent at once can't all slip under the limit.
  const shareToken = randomBytes(32).toString("base64url");
  const { data: row, error } = await db
    .from("prospect_shares")
    .insert({
      link_id: source.linkId,
      parent_id: source.shareId,
      token: shareToken,
      kind,
      sender,
      recipient: to,
      edits: source.edits,
      status: kind === "email" ? "pending" : "sent",
    })
    .select("id")
    .single();
  if (error) throw new Error(`Could not save the share: ${error.message}`);

  const problem = await overLimit(db, source.linkId, row.id, kind, to);
  if (problem) {
    await db.from("prospect_shares").delete().eq("id", row.id);
    return { error: problem, status: 429 };
  }

  const url = `${site}/s/${shareToken}`;
  if (kind === "email") {
    try {
      const mail = shareEmail({ sender, company: saved.company.name, url });
      if (await emailIsDemo()) {
        // Left as 'pending', so the Sharing page never says it was sent.
        const { subject, text } = mail;
        return { url, demo: { from: source.contact ?? "Techjays", to: to!, subject, text, url } };
      }
      await sendEmail({ ...mail, to: to!, replyTo: source.contact ?? undefined });
    } catch (e) {
      console.error("Sending the shared summary failed:", (e as Error).message);
      await db.from("prospect_shares").update({ status: "failed" }).eq("id", row.id);
      const why = failedPart(e).match(/error \d{3}/)?.[0] ?? "email isn't available";
      return { error: `The email couldn't be sent (${why}). You can copy a link instead.`, status: 502 };
    }
    await db.from("prospect_shares").update({ status: "sent" }).eq("id", row.id);
  }
  return { url };
}

async function overLimit(
  db: SupabaseClient,
  linkId: string,
  ownId: string,
  kind: "email" | "link",
  to: string | null,
): Promise<string | null> {
  const since = new Date(Date.now() - DAY_MS).toISOString();
  const recent = db.from("prospect_shares").select("id, recipient, status, created_at").eq("kind", kind);
  const mine = await recent.eq("link_id", linkId).gte("created_at", since).limit(200);
  if (mine.error) throw new Error(`Could not check the limit: ${mine.error.message}`);
  if (mine.data.length > PER_LINK[kind])
    return kind === "email"
      ? "That's the most emails this link can send in a day. Copy a link instead, or try tomorrow."
      : "That's the most links that can be made in a day. Try again tomorrow.";
  if (kind === "link") return null;
  const again = mine.data.some(
    (s) =>
      s.id !== ownId &&
      s.recipient === to &&
      s.status !== "failed" &&
      Date.now() - new Date(s.created_at).getTime() < SAME_PERSON_MS,
  );
  if (again) return "You just sent it to that address. Wait 10 minutes to send it again.";
  const all = await db
    .from("prospect_shares")
    .select("id")
    .eq("kind", "email")
    .gte("created_at", since)
    .limit(EMAILS_PER_DAY + 1);
  if (all.error) throw new Error(`Could not check the limit: ${all.error.message}`);
  return all.data.length > EMAILS_PER_DAY ? "Email isn't available right now. Copy a link instead." : null;
}

/** Notes that a prospect link or a shared summary was opened. */
export async function markOpened(db: SupabaseClient, token: string): Promise<void> {
  if (!isToken(token)) return;
  const now = new Date().toISOString();
  for (const table of ["prospect_links", "prospect_shares"]) {
    const { data } = await db.from(table).update({ last_opened_at: now }).eq("token", token).select("id, opened_at");
    if (!data?.length) continue;
    if (!data[0].opened_at) await db.from(table).update({ opened_at: now }).eq("id", data[0].id);
    return;
  }
}
