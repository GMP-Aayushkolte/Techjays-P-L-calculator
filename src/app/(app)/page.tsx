import { createAdminClient } from "@/lib/supabase/admin";
import { requirePageUser } from "@/lib/app-user";
import { SearchPanel, type RecentLookup } from "@/components/search/search-panel";
import { StatTiles, type HomeStats } from "@/components/home/home-overview";

export const dynamic = "force-dynamic";

export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  await requirePageUser();
  const { q } = await searchParams;
  const supabase = createAdminClient();
  const [recentRes, allRes, companiesRes] = await Promise.all([
    supabase
      .from("lookups")
      .select(
        "id, raw_input, input_kind, status, candidates, created_at, error_message, resolved_company_id, company:companies!lookups_resolved_company_id_fkey(name, domain), user:app_users!lookups_created_by_fkey(full_name, email)",
      )
      .order("created_at", { ascending: false })
      .limit(300),
    supabase.from("lookups").select("status, created_at").order("created_at", { ascending: false }).limit(5000),
    supabase.from("companies").select("id", { count: "exact", head: true }),
  ]);

  const recent: RecentLookup[] = (recentRes.data ?? []).map((r) => ({
    ...r,
    company: Array.isArray(r.company) ? (r.company[0] ?? null) : r.company,
    user: Array.isArray(r.user) ? (r.user[0] ?? null) : r.user,
  })) as RecentLookup[];

  const all = allRes.data ?? [];
  const count = (...st: string[]) => all.filter((l) => st.includes(l.status)).length;
  const weekAgo = Date.now() - 7 * 24 * 3600 * 1000;
  const stats: HomeStats = {
    total: all.length,
    ready: count("done", "partial"),
    needsChoice: count("needs_choice"),
    notFound: count("not_found"),
    failed: count("error"),
    last7d: all.filter((l) => new Date(l.created_at).getTime() >= weekAgo).length,
    companies: companiesRes.count ?? 0,
  };

  return <SearchPanel initialQuery={q ?? ""} recent={recent} tiles={<StatTiles s={stats} />} />;
}
