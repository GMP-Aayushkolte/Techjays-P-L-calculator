import { createAdminClient } from "@/lib/supabase/admin";
import { SearchPanel, type RecentLookup } from "@/components/search-panel";

export const dynamic = "force-dynamic";

export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q } = await searchParams;
  const supabase = createAdminClient();
  const { data } = await supabase
    .from("lookups")
    .select(
      "id, raw_input, input_kind, status, candidates, created_at, error_message, resolved_company_id, company:companies!lookups_resolved_company_id_fkey(name, domain), user:app_users!lookups_created_by_fkey(full_name, email)",
    )
    .order("created_at", { ascending: false })
    .limit(15);

  const recent: RecentLookup[] = (data ?? []).map((r) => ({
    ...r,
    company: Array.isArray(r.company) ? r.company[0] ?? null : r.company,
    user: Array.isArray(r.user) ? r.user[0] ?? null : r.user,
  })) as RecentLookup[];

  return <SearchPanel initialQuery={q ?? ""} recent={recent} />;
}
