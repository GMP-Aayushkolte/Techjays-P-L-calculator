import { requireUser, json } from "@/lib/http";

const UUID = /^[0-9a-f-]{36}$/i;
type Ctx = { params: Promise<{ id: string }> };

export interface LookupSummary {
  session_id: string;
  company: {
    name: string;
    domain: string | null;
    linkedin_url: string | null;
    industry: string | null;
    hq_city: string | null;
    hq_country: string | null;
    last_enriched_at: string | null;
  };
  person: { full_name: string | null; title: string | null; seniority: string | null; email: string | null; linkedin_url: string | null } | null;
  sources: {
    source: "apollo" | "clay" | "moldsets";
    state: "ok" | "not_found" | "error" | "rate_limited" | "none";
    fetched_at: string | null;
    facts: { field_key: string; value_num: number | null }[];
  }[];
}

// What a lookup found, grouped by source, for the results shown under the search form.
// Only explicit columns: raw provider payloads (which can include revenue) never leave the server.
export async function GET(_req: Request, { params }: Ctx) {
  const { id } = await params;
  if (!UUID.test(id)) return json({ error: "Bad session id." }, 400);
  const auth = await requireUser();
  if (auth.error) return auth.error;
  const db = auth.supabase;

  const { data: session } = await db.from("calculator_sessions").select("id, company_id, lookup_id").eq("id", id).maybeSingle();
  if (!session) return json({ error: "Session not found." }, 404);

  const [company, facts, snaps, lookup] = await Promise.all([
    db.from("companies").select("name, domain, linkedin_url, industry, hq_city, hq_country, last_enriched_at").eq("id", session.company_id).single(),
    db.from("company_facts").select("field_key, value_num, source").eq("company_id", session.company_id).eq("is_current", true),
    db.from("source_snapshots").select("source, state, fetched_at").eq("company_id", session.company_id).order("fetched_at", { ascending: false }).limit(30),
    session.lookup_id ? db.from("lookups").select("resolved_person_id").eq("id", session.lookup_id).maybeSingle() : Promise.resolve({ data: null }),
  ]);

  const personId = (lookup.data as { resolved_person_id: string | null } | null)?.resolved_person_id;
  const person = personId
    ? (await db.from("people").select("full_name, title, seniority, email, linkedin_url").eq("id", personId).maybeSingle()).data
    : null;

  const sources = (["apollo", "clay", "moldsets"] as const).map((src) => {
    const snap = (snaps.data ?? []).find((s) => s.source === src);
    return {
      source: src,
      state: (snap?.state ?? "none") as LookupSummary["sources"][number]["state"],
      fetched_at: snap?.fetched_at ?? null,
      facts: (facts.data ?? [])
        .filter((f) => f.source === src)
        .map((f) => ({ field_key: f.field_key as string, value_num: f.value_num == null ? null : Number(f.value_num) })),
    };
  });

  const body: LookupSummary = { session_id: id, company: company.data as LookupSummary["company"], person: person ?? null, sources };
  return json(body);
}
