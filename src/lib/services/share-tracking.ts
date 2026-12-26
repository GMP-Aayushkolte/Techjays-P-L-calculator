import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { shareTree, type ShareNode, type ShareRow } from "@/lib/share-tree";

export const LINKS_SHOWN = 100;

export interface TrackedLink {
  id: string;
  session_id: string;
  company: string;
  recipient: string | null;
  active: boolean;
  created_at: string;
  created_by: string | null;
  edited_at: string | null;
  opened_at: string | null;
  last_opened_at: string | null;
  shares: ShareNode[];
}

const one = <T>(v: T | T[] | null | undefined): T | null => (Array.isArray(v) ? v[0] : v) ?? null;

/** The newest prospect links with everyone the summary was passed on to; one calculator's only, if given. */
export async function trackShares(db: SupabaseClient, sessionId: string | null): Promise<TrackedLink[]> {
  let query = db
    .from("prospect_links")
    .select(
      "id, session_id, recipient, active, created_at, edited_at, opened_at, last_opened_at, author:app_users(full_name, email)",
    )
    .order("created_at", { ascending: false })
    .limit(LINKS_SHOWN);
  if (sessionId) query = query.eq("session_id", sessionId);
  const links = await query;
  if (links.error) throw new Error(`Could not load the links: ${links.error.message}`);
  if (!links.data.length) return [];

  const names = await companyNames(db, [...new Set(links.data.map((l) => l.session_id as string))]);
  const shares = await db
    .from("prospect_shares")
    .select("id, link_id, parent_id, kind, sender, recipient, status, created_at, opened_at, last_opened_at")
    .in(
      "link_id",
      links.data.map((l) => l.id),
    )
    .order("created_at", { ascending: false })
    .limit(1000);
  if (shares.error) throw new Error(`Could not load the shares: ${shares.error.message}`);
  const byLink = new Map<string, ShareRow[]>();
  for (const { link_id, ...share } of shares.data as (ShareRow & { link_id: string })[])
    byLink.set(link_id, [...(byLink.get(link_id) ?? []), share]);

  return links.data.map(({ author, ...link }) => {
    const by = one(author as unknown as { full_name: string | null; email: string } | null);
    return {
      ...link,
      company: names.get(link.session_id) ?? "Unknown company",
      created_by: by?.full_name || by?.email || null,
      shares: shareTree(byLink.get(link.id) ?? []),
    };
  });
}

/** Company name by calculator session id. */
async function companyNames(db: SupabaseClient, sessionIds: string[]): Promise<Map<string, string>> {
  const sessions = await db.from("calculator_sessions").select("id, company_id").in("id", sessionIds);
  if (sessions.error) throw new Error(`Could not load the calculators: ${sessions.error.message}`);
  const ids = [...new Set(sessions.data.map((s) => s.company_id as string))];
  const companies = await db.from("companies").select("id, name").in("id", ids);
  if (companies.error) throw new Error(`Could not load the companies: ${companies.error.message}`);
  const byId = new Map(companies.data.map((c) => [c.id as string, c.name as string]));
  return new Map(sessions.data.map((s) => [s.id as string, byId.get(s.company_id) ?? "Unknown company"]));
}
