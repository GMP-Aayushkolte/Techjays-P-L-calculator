import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { failedPart } from "@/lib/failed-part";
import { isToken, newToken } from "@/lib/link-token";
import { cleanEdits, type ProspectEdits } from "@/lib/prospect-case";
import { openSavedCase, type SavedRow } from "@/lib/saved-case";
import { cleanEmail, cleanName, shareEmail, type DemoEmail } from "@/lib/share-text";
import { GUEST_EMAIL, one, type Joined } from "@/lib/supabase/rows";
import { sendOrDemo } from "./email";

// Anyone with a link can send, so sending is capped: per prospect link, and for everyone together.
const DAY_MS = 24 * 3_600_000;
const PER_LINK = { email: 10, link: 30 };
const EMAILS_PER_DAY = 60;
const SAME_PERSON_MS = 10 * 60_000;

const LINK =
  "id, active, edits, author:app_users(email), result:calculator_results(inputs, settings, outputs, computed_at)";
type LinkRow = {
  id: string;
  active: boolean;
  edits: unknown;
  author: Joined<{ email: string }>;
  result: Joined<SavedRow>;
};
type ShareSource = { id: string; sender: string; edits: unknown };

interface Source {
  linkId: string;
  /** The share this page came from, or null on the prospect's own link. */
  shareId: string | null;
  sender: string | null;
  saved: SavedRow;
  edits: ProspectEdits;
  /** Where replies go: the staff member who made the link, when known. */
  contact: string | null;
}

/** The prospect link or shared summary behind a token, or null when it is unknown or switched off. */
async function findSource(db: SupabaseClient, token: string): Promise<Source | null> {
  if (!isToken(token)) return null;
  const direct = await db.from("prospect_links").select(LINK).eq("token", token).maybeSingle();
  if (direct.error) throw new Error(`Could not open the link: ${direct.error.message}`);
  if (direct.data) return toSource(direct.data as unknown as LinkRow, null);
  return openShare(db, token);
}

/** What a shared summary shows, or null when it is unknown or switched off. */
export async function openShare(db: SupabaseClient, token: string): Promise<Source | null> {
  if (!isToken(token)) return null;
  const { data, error } = await db
    .from("prospect_shares")
    .select(`id, sender, edits, link:prospect_links(${LINK})`)
    .eq("token", token)
    .maybeSingle();
  if (error) throw new Error(`Could not open the shared summary: ${error.message}`);
  const share = data as unknown as (ShareSource & { link: Joined<LinkRow> }) | null;
  const link = one(share?.link);
  return share && link ? toSource(link, share) : null;
}

function toSource(link: LinkRow, share: ShareSource | null): Source | null {
  const saved = one(link.result);
  if (!link.active || !saved) return null;
  const author = one(link.author)?.email;
  return {
    linkId: link.id,
    shareId: share?.id ?? null,
    sender: share?.sender ?? null,
    saved,
    edits: cleanEdits((share ?? link).edits),
    contact: author && author !== GUEST_EMAIL ? author : null,
  };
}

type Made = { url: string; demo?: DemoEmail } | { error: string; status: number };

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

  // Saved first, then counted: several requests sent at once can't all slip under the limit.
  const shareToken = newToken();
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
  if (kind === "link") return { url };
  try {
    const mail = shareEmail({ sender, company: openSavedCase(source.saved).company.name, url });
    const demo = await sendOrDemo({ ...mail, to: to!, replyTo: source.contact ?? undefined }, url);
    // Left as 'pending', so the Sharing page never says it was sent.
    if (demo) return { url, demo };
  } catch (e) {
    console.error("Sending the shared summary failed:", (e as Error).message);
    await db.from("prospect_shares").update({ status: "failed" }).eq("id", row.id);
    const why = failedPart(e).match(/error \d{3}/)?.[0] ?? "email isn't available";
    return { error: `The email couldn't be sent (${why}). You can copy a link instead.`, status: 502 };
  }
  await db.from("prospect_shares").update({ status: "sent" }).eq("id", row.id);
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
