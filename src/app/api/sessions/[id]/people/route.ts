import { isUuid, json, requireUser } from "@/lib/http";
import { DEPARTMENTS } from "@/lib/fields";

type Ctx = { params: Promise<{ id: string }> };
const DEPT_KEYS = new Set<string>([...DEPARTMENTS.map((d) => d.key), "dept_other"]);

export interface Person {
  name: string;
  title: string;
  dept: string;
  /** LinkedIn profile link, when a source had one. */
  url: string | null;
  /** Sources that listed this person: a = Apollo, m = MoltSets, c = Clay. */
  src: string;
}
export interface PeoplePage {
  total: number;
  /** People that match the search and department filter. */
  matched: number;
  withLinkedIn: number;
  byDept: Record<string, number>;
  /** Where each department's people work, when a source gave countries: { dept_finance: { India: 34 } }. */
  countries: Record<string, Record<string, number>>;
  /** Where the whole company's people work ({ India: 700, "United States": 250 }), from MoltSets. */
  companyCountries: Record<string, number>;
  people: Person[];
  fetchedAt: string | null;
}

/**
 * GET ?q=&dept=&offset=&limit= : the people counted for this company's staff numbers, each person once,
 * from the latest staff count (Apollo + MoltSets + Clay). Filtered and paged on the server: big companies
 * have thousands.
 */
export async function GET(req: Request, { params }: Ctx) {
  const { id } = await params;
  if (!isUuid(id)) return json({ error: "Bad session id." }, 400);
  const auth = await requireUser();
  if (auth.error) return auth.error;
  const db = auth.supabase;
  const url = new URL(req.url);
  const q = (url.searchParams.get("q") ?? "").trim().toLowerCase().slice(0, 80);
  const dept = url.searchParams.get("dept") ?? "";
  const offset = Math.max(0, Number(url.searchParams.get("offset")) || 0);
  const limit = Math.min(100, Math.max(1, Number(url.searchParams.get("limit")) || 50));

  const { data: session } = await db.from("calculator_sessions").select("company_id").eq("id", id).maybeSingle();
  if (!session) return json({ error: "Session not found." }, 404);
  const { data: snap } = await db
    .from("source_snapshots")
    .select("fetched_at, people:response->people")
    .eq("company_id", session.company_id)
    .eq("source", "apollo")
    .eq("endpoint", "people/departments")
    .eq("state", "ok")
    .order("fetched_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  // People per country from MoltSets totals (whole company, and per team), saved after each fresh lookup.
  const { data: mix } = await db
    .from("source_snapshots")
    .select("company:response->company, countries:response->countries")
    .eq("company_id", session.company_id)
    .eq("source", "moldsets")
    .eq("endpoint", "people/countries")
    .eq("state", "ok")
    .order("fetched_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  // Saved entries: [linkedin key, name key, title, sources, name, LinkedIn link, department, country]. Counts
  // saved before names were kept have no name: they are skipped, and the list fills in at the next refresh.
  const raw = Array.isArray(snap?.people) ? (snap.people as unknown[]) : [];
  const all: Person[] = [];
  const countries: Record<string, Record<string, number>> = {};
  for (const e of raw) {
    if (Array.isArray(e) && typeof e[7] === "string" && e[7].trim()) {
      const d = typeof e[6] === "string" && DEPT_KEYS.has(e[6]) ? e[6] : "dept_other";
      const c = e[7].trim().slice(0, 60);
      (countries[d] ??= {})[c] = (countries[d][c] ?? 0) + 1;
    }
    if (!Array.isArray(e) || typeof e[4] !== "string" || !e[4].trim()) continue;
    const link = typeof e[5] === "string" && /^https:\/\/www\.linkedin\.com\/in\//.test(e[5]) ? e[5] : null;
    // Profile names carry emoji and symbols ("©️Shawn Carter", "📐 Simon"): trim them off the ends.
    const name = e[4].replace(/^[^\p{L}]+|[^\p{L}.)]+$/gu, "").trim();
    if (!name) continue;
    all.push({
      name,
      title: typeof e[2] === "string" ? e[2] : "",
      dept: typeof e[6] === "string" && DEPT_KEYS.has(e[6]) ? e[6] : "dept_other",
      url: link,
      src: typeof e[3] === "string" ? e[3] : "",
    });
  }
  // Per team, the source that knows the country of more people wins (the two are never added up).
  const mixTeams = counts(mix?.countries);
  for (const [d, c] of Object.entries(mixTeams)) {
    if (!DEPT_KEYS.has(d)) continue;
    const size = (x: Record<string, number> | undefined) => Object.values(x ?? {}).reduce((a, n) => a + n, 0);
    if (size(c) > size(countries[d])) countries[d] = c;
  }
  const companyCountries = flat(mix?.company);

  // People with a LinkedIn profile and a full name first, then by name.
  const rank = (p: Person) => (p.url ? 0 : 2) + (/ [A-Z]\.$/.test(p.name) ? 1 : 0);
  // Names that read as names (a capital, then letters) before handles like "A M" or "xyz".
  const odd = (p: Person) => (/^\p{Lu}\p{L}+/u.test(p.name) && /\s/.test(p.name) ? 0 : 4);
  all.sort(
    (a, b) => rank(a) + odd(a) - (rank(b) + odd(b)) || a.name.localeCompare(b.name, "en", { sensitivity: "base" }),
  );

  const byDept: Record<string, number> = {};
  for (const p of all) byDept[p.dept] = (byDept[p.dept] ?? 0) + 1;
  const hits = all.filter(
    (p) => (!dept || p.dept === dept) && (!q || p.name.toLowerCase().includes(q) || p.title.toLowerCase().includes(q)),
  );
  const body: PeoplePage = {
    total: all.length,
    matched: hits.length,
    withLinkedIn: all.filter((p) => p.url).length,
    byDept,
    countries,
    companyCountries,
    people: hits.slice(offset, offset + limit),
    fetchedAt: (snap?.fetched_at as string | undefined) ?? null,
  };
  return json(body);
}

/** { country: count } from stored JSON, numbers only. */
function flat(v: unknown): Record<string, number> {
  const out: Record<string, number> = {};
  if (!v || typeof v !== "object" || Array.isArray(v)) return out;
  for (const [k, n] of Object.entries(v as Record<string, unknown>)) {
    const x = Number(n);
    if (k.trim() && Number.isFinite(x) && x > 0) out[k.trim().slice(0, 60)] = x;
  }
  return out;
}

/** { dept: { country: count } } from stored JSON. */
function counts(v: unknown): Record<string, Record<string, number>> {
  const out: Record<string, Record<string, number>> = {};
  if (!v || typeof v !== "object" || Array.isArray(v)) return out;
  for (const [d, c] of Object.entries(v as Record<string, unknown>)) {
    const f = flat(c);
    if (Object.keys(f).length) out[d] = f;
  }
  return out;
}
