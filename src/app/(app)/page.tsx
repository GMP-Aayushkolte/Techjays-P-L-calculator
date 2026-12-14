import { createAdminClient } from "@/lib/supabase/admin";
import { SearchPanel, type RecentLookup } from "@/components/search-panel";
import { Overview, StatTiles, type HomeStats } from "@/components/home-overview";

export const dynamic = "force-dynamic";

const SOURCES = [
  { key: "apollo", label: "Apollo" },
  { key: "clay", label: "Clay" },
  { key: "moldsets", label: "MoltSets" },
] as const;

export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q } = await searchParams;
  const supabase = createAdminClient();
  const [recentRes, allRes, snapRes, companiesRes] = await Promise.all([
    supabase
      .from("lookups")
      .select(
        "id, raw_input, input_kind, status, candidates, created_at, error_message, resolved_company_id, company:companies!lookups_resolved_company_id_fkey(name, domain), user:app_users!lookups_created_by_fkey(full_name, email)",
      )
      .order("created_at", { ascending: false })
      .limit(60),
    supabase.from("lookups").select("status, created_at").order("created_at", { ascending: false }).limit(5000),
    supabase.from("source_snapshots").select("source, state, credits_used").limit(10000),
    supabase.from("companies").select("id", { count: "exact", head: true }),
  ]);

  const recent: RecentLookup[] = (recentRes.data ?? []).map((r) => ({
    ...r,
    company: Array.isArray(r.company) ? r.company[0] ?? null : r.company,
    user: Array.isArray(r.user) ? r.user[0] ?? null : r.user,
  })) as RecentLookup[];

  const all = allRes.data ?? [];
  const count = (...st: string[]) => all.filter((l) => st.includes(l.status)).length;
  const weekAgo = Date.now() - 7 * 24 * 3600 * 1000;
  const snaps = snapRes.data ?? [];
  const stats: HomeStats = {
    total: all.length,
    ready: count("done", "partial"),
    needsChoice: count("needs_choice"),
    notFound: count("not_found"),
    failed: count("error"),
    last7d: all.filter((l) => new Date(l.created_at).getTime() >= weekAgo).length,
    companies: companiesRes.count ?? 0,
    sources: SOURCES.map((s) => {
      const mine = snaps.filter((x) => x.source === s.key);
      return {
        ...s,
        ok: mine.filter((x) => x.state === "ok").length,
        notFound: mine.filter((x) => x.state === "not_found").length,
        failed: mine.filter((x) => x.state === "error" || x.state === "rate_limited").length,
        credits: mine.reduce((sum, x) => sum + Number(x.credits_used ?? 0), 0),
      };
    }),
  };

  return (
    <SearchPanel
      initialQuery={q ?? ""}
      recent={recent}
      tiles={<StatTiles s={stats} />}
      overview={<Overview s={stats} />}
    />
  );
}
