import { isUuid, json, requireUser } from "@/lib/http";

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
  person: {
    full_name: string | null;
    title: string | null;
    seniority: string | null;
    email: string | null;
    linkedin_url: string | null;
    headline: string | null;
    location: string | null;
    departments: string[];
  } | null;
  /** Best value per field across every source. */
  info: { field_key: string; value_num: number | null; source: string }[];
  /** Descriptive company details from Apollo. Never revenue. */
  about: {
    description: string | null;
    founded_year: number | null;
    website: string | null;
    phone: string | null;
    address: string | null;
    keywords: string[];
    technologies: string[];
    socials: { label: string; url: string }[];
  };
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
  if (!isUuid(id)) return json({ error: "Bad session id." }, 400);
  const auth = await requireUser();
  if (auth.error) return auth.error;
  const db = auth.supabase;

  const { data: session } = await db
    .from("calculator_sessions")
    .select("id, company_id, lookup_id")
    .eq("id", id)
    .maybeSingle();
  if (!session) return json({ error: "Session not found." }, 404);

  const [company, facts, best, snaps, apolloSnap, lookup] = await Promise.all([
    db
      .from("companies")
      .select("name, domain, linkedin_url, industry, hq_city, hq_country, last_enriched_at")
      .eq("id", session.company_id)
      .single(),
    db
      .from("company_facts")
      .select("field_key, value_num, source")
      .eq("company_id", session.company_id)
      .eq("is_current", true),
    db.from("v_company_best_facts").select("field_key, value_num, source").eq("company_id", session.company_id),
    db
      .from("source_snapshots")
      .select("source, state, fetched_at")
      .eq("company_id", session.company_id)
      .order("fetched_at", { ascending: false })
      .limit(30),
    // The raw Apollo payload is read here only to pick descriptive fields; it is never sent to the browser.
    db
      .from("source_snapshots")
      .select("*")
      .eq("company_id", session.company_id)
      .eq("source", "apollo")
      .neq("endpoint", "people/departments")
      .eq("state", "ok")
      .order("fetched_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    session.lookup_id
      ? db.from("lookups").select("resolved_person_id").eq("id", session.lookup_id).maybeSingle()
      : Promise.resolve({ data: null }),
  ]);

  if (!company.data) return json({ error: "Company not found." }, 404);

  const personId = (lookup.data as { resolved_person_id: string | null } | null)?.resolved_person_id;
  const personRow = personId ? (await db.from("people").select("*").eq("id", personId).maybeSingle()).data : null;
  const person = personRow ? pickPerson(personRow as Row) : null;
  const about = pickAbout(findPayload(apolloSnap.data as Row | null, "organization"));

  const sources = (["apollo", "clay", "moldsets"] as const).map((src) => {
    const snap = (snaps.data ?? []).find((s) => s.source === src);
    return {
      source: src,
      state: (snap?.state ?? "none") as LookupSummary["sources"][number]["state"],
      fetched_at: snap?.fetched_at ?? null,
      facts: (facts.data ?? [])
        .filter((f) => f.source === src)
        .map((f) => ({
          field_key: f.field_key as string,
          value_num: f.value_num == null ? null : Number(f.value_num),
        })),
    };
  });

  const info = (best.data ?? []).map((f) => ({
    field_key: f.field_key as string,
    value_num: f.value_num == null ? null : Number(f.value_num),
    source: f.source as string,
  }));

  const body: LookupSummary = {
    session_id: id,
    company: company.data as LookupSummary["company"],
    person,
    info,
    about,
    sources,
  };
  return json(body);
}

type Row = Record<string, unknown>;
const str = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : null);
const isObj = (v: unknown): v is Row => !!v && typeof v === "object" && !Array.isArray(v);

/** Finds the provider payload in a row whatever its column is called: the jsonb object holding `key`. */
function findPayload(row: Row | null, key: string): Row {
  if (!row) return {};
  for (const v of Object.values(row)) if (isObj(v) && isObj(v[key])) return v[key] as Row;
  return {};
}

function pickAbout(o: Row): LookupSummary["about"] {
  const addr =
    str(o.raw_address) ?? ([o.street_address, o.city, o.state, o.country].map(str).filter(Boolean).join(", ") || null);
  const tech = Array.isArray(o.current_technologies)
    ? (o.current_technologies as Row[]).map((t) => str(t?.name)).filter((t): t is string => !!t)
    : Array.isArray(o.technology_names)
      ? (o.technology_names as unknown[]).map(str).filter((t): t is string => !!t)
      : [];
  const socials = (
    [
      ["LinkedIn", o.linkedin_url],
      ["X / Twitter", o.twitter_url],
      ["Facebook", o.facebook_url],
    ] as const
  )
    .map(([label, url]): { label: string; url: string | null } => ({ label, url: str(url) }))
    .filter((s): s is { label: string; url: string } => !!s.url && /^https?:\/\//.test(s.url));
  const year = Number(o.founded_year);
  const phone = isObj(o.primary_phone)
    ? (str(o.primary_phone.sanitized_number) ?? str(o.primary_phone.number))
    : str(o.phone);
  return {
    description: str(o.short_description) ?? str(o.seo_description),
    founded_year: Number.isFinite(year) && year > 1700 ? year : null,
    website: str(o.website_url),
    phone,
    address: addr,
    keywords: Array.isArray(o.keywords)
      ? (o.keywords as unknown[])
          .map(str)
          .filter((k): k is string => !!k)
          .slice(0, 10)
      : [],
    technologies: tech.slice(0, 10),
    socials,
  };
}

function pickPerson(r: Row): NonNullable<LookupSummary["person"]> {
  // Extra Apollo fields may sit in a jsonb column (e.g. raw); read them from there if present.
  const extra: Row =
    (Object.values(r).find((v) => isObj(v) && ("headline" in v || "city" in v || "departments" in v)) as Row) ?? {};
  const get = (k: string) => str(r[k]) ?? str(extra[k]);
  const location = [get("city"), get("state"), get("country")].filter(Boolean).join(", ") || null;
  const deps = (r.departments ?? extra.departments) as unknown;
  return {
    full_name: get("full_name") ?? get("name"),
    title: get("title"),
    seniority: get("seniority"),
    email: get("email"),
    linkedin_url: get("linkedin_url"),
    headline: get("headline"),
    location,
    departments: Array.isArray(deps) ? deps.map(str).filter((d): d is string => !!d) : [],
  };
}
