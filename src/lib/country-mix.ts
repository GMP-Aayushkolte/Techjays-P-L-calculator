import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { DEPARTMENTS } from "./fields";
import type { CountryMix } from "./regions";

const DEPT_KEYS = new Set<string>([...DEPARTMENTS.map((d) => d.key), "dept_other"]);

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

/**
 * Where a company's people work, per team, from two stored sources:
 * - the staff count's people list (Apollo + MoltSets + Clay), each person's country as the 8th item;
 * - MoltSets totals per country (whole company and per team), saved after a fresh lookup.
 * Per team, the source that knows the country of more people wins; the two are never added up.
 */
export function mixFrom(people: unknown, molt: { company?: unknown; countries?: unknown } | null): CountryMix {
  const countries: Record<string, Record<string, number>> = {};
  for (const e of Array.isArray(people) ? people : []) {
    if (!Array.isArray(e) || typeof e[7] !== "string" || !e[7].trim()) continue;
    const d = typeof e[6] === "string" && DEPT_KEYS.has(e[6]) ? e[6] : "dept_other";
    const c = e[7].trim().slice(0, 60);
    (countries[d] ??= {})[c] = (countries[d][c] ?? 0) + 1;
  }
  const size = (x: Record<string, number> | undefined) => Object.values(x ?? {}).reduce((a, n) => a + n, 0);
  const teams = molt?.countries && typeof molt.countries === "object" ? molt.countries : {};
  for (const [d, c] of Object.entries(teams as Record<string, unknown>)) {
    const f = flat(c);
    if (DEPT_KEYS.has(d) && size(f) > size(countries[d])) countries[d] = f;
  }
  return { countries, companyCountries: flat(molt?.company) };
}

/** The latest MoltSets country totals for a company (null when none were saved). */
export async function loadMoltMix(db: SupabaseClient, companyId: string) {
  const { data } = await db
    .from("source_snapshots")
    .select("company:response->company, countries:response->countries")
    .eq("company_id", companyId)
    .eq("source", "moldsets")
    .eq("endpoint", "people/countries")
    .eq("state", "ok")
    .order("fetched_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  return (data as { company?: unknown; countries?: unknown } | null) ?? null;
}

/** Where a company's people work, read from the latest staff count and MoltSets totals. */
export async function loadCountryMix(db: SupabaseClient, companyId: string): Promise<CountryMix> {
  const [{ data: snap }, molt] = await Promise.all([
    db
      .from("source_snapshots")
      .select("people:response->people")
      .eq("company_id", companyId)
      .eq("source", "apollo")
      .eq("endpoint", "people/departments")
      .eq("state", "ok")
      .order("fetched_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    loadMoltMix(db, companyId),
  ]);
  return mixFrom(snap?.people, molt);
}
