import { DEFAULT_SETTINGS, isDeptRateKey } from "@/lib/calculator";
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { DbSource, ProviderSource } from "./fields";

// Everything the dashboard needs for one calculator session.
// Columns are listed explicitly: raw provider payloads (which can include
// revenue) are never sent to the browser.

export interface SessionRow {
  id: string;
  company_id: string;
  lookup_id: string | null;
  name: string;
  pitch: "C1" | "C2" | "C3" | "C4";
  /** Null until supabase/calculator-v2.sql has run, or until the AE sets them. */
  project_name: string | null;
  areas: string[] | null;
  /** Settings changed for this calculator only. Empty until supabase/calculator-v2.sql has run. */
  overrides: Record<string, number>;
  scenario: "low" | "base" | "high";
  status: "draft" | "shared" | "archived";
  created_at: string;
  updated_at: string;
}

export interface CompanyRow {
  id: string;
  name: string;
  domain: string | null;
  linkedin_url: string | null;
  industry: string | null;
  hq_city: string | null;
  hq_country: string | null;
  last_enriched_at: string | null;
  /** Logo from the company's latest Apollo record (https only), or null. */
  logo_url: string | null;
}

export interface SessionInput {
  field_key: string;
  value_num: number | null;
  origin: DbSource;
  note: string | null;
  updated_at: string;
  source_fetched_at: string | null;
  source_value: number | null;
  differs_from_source: boolean | null;
}

export interface Fact {
  field_key: string;
  value_num: number | null;
  source: DbSource;
  fetched_at: string;
}

export interface SourceStatus {
  source: ProviderSource;
  state: "ok" | "not_found" | "error" | "rate_limited" | "pending" | "none";
  fetched_at: string | null;
  expires_at: string | null;
}

export interface EditRow {
  id: string;
  field_key: string;
  old_value: number | null;
  new_value: number | null;
  old_origin: DbSource | null;
  note: string | null;
  edited_at: string;
  editor: { full_name: string | null; email: string } | null;
}

export interface SettingRow {
  key: string;
  value: number;
  unit: string | null;
  source_note: string;
  is_assumption: boolean;
  updated_at: string;
}

export interface SessionData {
  session: SessionRow;
  company: CompanyRow;
  inputs: SessionInput[];
  /** All current facts from every source (for conflicts and the 6/24-month growth). */
  facts: Fact[];
  /** Chosen value per field (v_company_best_facts). */
  best: Fact[];
  sources: SourceStatus[];
  settings: SettingRow[];
  edits: EditRow[];
  lookupCreatedAt: string | null;
}

const num = (v: unknown) => (v === null || v === undefined ? null : Number(v));

export async function loadSession(supabase: SupabaseClient, id: string): Promise<SessionData | null> {
  const cols = "id, company_id, lookup_id, name, pitch, scenario, status, created_at, updated_at";
  // project_name, areas and overrides don't exist until supabase/calculator-v2.sql runs: fall back step by step.
  let session: Record<string, unknown> | null = null;
  for (const extra of [", project_name, areas, overrides", ", project_name, areas", ""]) {
    const res = await supabase.from("calculator_sessions").select(`${cols}${extra}`).eq("id", id).maybeSingle();
    if (res.error) continue;
    session = res.data
      ? { project_name: null, areas: null, overrides: {}, ...(res.data as unknown as Record<string, unknown>) }
      : null;
    break;
  }
  if (!session) return null;
  session.overrides = cleanOverrides(session.overrides);

  const companyId = session.company_id as string;
  const [company, inputs, facts, best, snaps, settings, edits, lookup, logo] = await Promise.all([
    supabase
      .from("companies")
      .select("id, name, domain, linkedin_url, industry, hq_city, hq_country, last_enriched_at")
      .eq("id", companyId)
      .single(),
    supabase
      .from("v_session_inputs")
      .select("field_key, value_num, origin, note, updated_at, source_fetched_at, source_value, differs_from_source")
      .eq("session_id", id),
    supabase
      .from("company_facts")
      .select("field_key, value_num, source, fetched_at")
      .eq("company_id", companyId)
      .eq("is_current", true),
    supabase
      .from("v_company_best_facts")
      .select("field_key, value_num, source, fetched_at")
      .eq("company_id", companyId),
    supabase
      .from("source_snapshots")
      .select("source, state, fetched_at, expires_at")
      .eq("company_id", companyId)
      .order("fetched_at", { ascending: false })
      .limit(30),
    supabase
      .from("calculator_settings")
      .select("key, value, unit, source_note, is_assumption, updated_at")
      .order("key"),
    supabase
      .from("input_edits")
      .select(
        "id, field_key, old_value, new_value, old_origin, note, edited_at, editor:app_users!input_edits_edited_by_fkey(full_name, email)",
      )
      .eq("session_id", id)
      .order("edited_at", { ascending: false })
      .limit(200),
    session.lookup_id
      ? supabase.from("lookups").select("created_at").eq("id", session.lookup_id).maybeSingle()
      : Promise.resolve({ data: null }),
    // Only the logo field of the Apollo company record: the raw payload never leaves the server.
    supabase
      .from("source_snapshots")
      .select("logo:response->organization->>logo_url")
      .eq("company_id", companyId)
      .eq("source", "apollo")
      .neq("endpoint", "people/departments")
      .eq("state", "ok")
      .order("fetched_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);
  const logoUrl = (logo.data as { logo: unknown } | null)?.logo;

  const lookupCreatedAt = (lookup.data as { created_at: string } | null)?.created_at ?? null;

  // Latest snapshot per provider becomes its status chip.
  const sources: SourceStatus[] = (["apollo", "clay", "moldsets"] as ProviderSource[]).map((src) => {
    const s = (snaps.data ?? []).find((r) => r.source === src);
    if (!s) return { source: src, state: "none", fetched_at: null, expires_at: null };
    return { source: src, state: s.state, fetched_at: s.fetched_at, expires_at: s.expires_at };
  });

  return {
    session: session as unknown as SessionRow,
    company: {
      ...(company.data as Omit<CompanyRow, "logo_url">),
      logo_url: typeof logoUrl === "string" && logoUrl.startsWith("https://") ? logoUrl : null,
    },
    inputs: (inputs.data ?? []).map((r) => ({
      ...r,
      value_num: num(r.value_num),
      source_value: num(r.source_value),
    })) as SessionInput[],
    facts: (facts.data ?? []).map((r) => ({ ...r, value_num: num(r.value_num) })) as Fact[],
    best: (best.data ?? []).map((r) => ({ ...r, value_num: num(r.value_num) })) as Fact[],
    sources,
    settings: (settings.data ?? []).map((r) => ({ ...r, value: Number(r.value) })) as SettingRow[],
    edits: (edits.data ?? []).map((r) => ({
      ...r,
      old_value: num(r.old_value),
      new_value: num(r.new_value),
      editor: Array.isArray(r.editor) ? (r.editor[0] ?? null) : r.editor,
    })) as EditRow[],
    lookupCreatedAt,
  };
}

/**
 * Puts every value the sources found into the session's empty fields, including ones an AE
 * cleared: a blank is never more useful than a real figure. A field the AE typed a number into
 * is left alone.
 * Returns true when anything was filled.
 */
export async function fillFromSources(supabase: SupabaseClient, sessionId: string, userId: string): Promise<boolean> {
  const { data: session } = await supabase
    .from("calculator_sessions")
    .select("company_id")
    .eq("id", sessionId)
    .maybeSingle();
  if (!session) return false;
  const [inputs, best] = await Promise.all([
    supabase.from("v_session_inputs").select("field_key, value_num, origin").eq("session_id", sessionId),
    supabase.from("v_company_best_facts").select("field_key, value_num").eq("company_id", session.company_id),
  ]);
  const have = new Map((inputs.data ?? []).map((r) => [r.field_key as string, r]));
  const missing = (best.data ?? [])
    .filter((f) => f.value_num != null)
    .map((f) => f.field_key as string)
    .filter((k) => {
      const r = have.get(k);
      return !r || r.value_num == null;
    });
  if (!missing.length) return false;
  await Promise.all(
    missing.map((k) => supabase.rpc("reset_input", { p_session: sessionId, p_field: k, p_user: userId })),
  );
  return true;
}

/** Keeps only known setting keys with non-negative numbers, and per-department rates (-1 = same as the company). */
export function cleanOverrides(v: unknown): Record<string, number> {
  if (!v || typeof v !== "object" || Array.isArray(v)) return {};
  const out: Record<string, number> = {};
  for (const [k, x] of Object.entries(v as Record<string, unknown>)) {
    const n = Number(x);
    if (!Number.isFinite(n)) continue;
    if (k in DEFAULT_SETTINGS && n >= 0) out[k] = n;
    else if (isDeptRateKey(k) && (n >= 0 || n === -1)) out[k] = n;
  }
  return out;
}
