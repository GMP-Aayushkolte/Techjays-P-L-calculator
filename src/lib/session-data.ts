import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { DEFAULT_SETTINGS, RETIRED_SETTINGS, isDeptRateKey } from "./calculator";
import type { DbSource } from "./fields";
import { isMissingColumn, one } from "./supabase/rows";

// Everything the dashboard needs for one calculator session.
// Columns are listed explicitly: raw provider payloads (which can include
// revenue) are never sent to the browser.

interface SessionRow {
  id: string;
  company_id: string;
  lookup_id: string | null;
  /** Settings changed for this calculator only. */
  overrides: Record<string, number>;
  updated_at: string;
}

interface CompanyRow {
  id: string;
  name: string;
  domain: string | null;
  industry: string | null;
  hq_city: string | null;
  hq_country: string | null;
  /** Logo from the company's latest Apollo record (https only), or null. */
  logo_url: string | null;
}

export interface SessionInput {
  field_key: string;
  value_num: number | null;
  origin: DbSource;
  note: string | null;
  source_fetched_at: string | null;
  source_value: number | null;
}

export interface Fact {
  field_key: string;
  value_num: number | null;
  source: DbSource;
  fetched_at: string;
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

export interface SessionData {
  session: SessionRow;
  company: CompanyRow;
  inputs: SessionInput[];
  /** All current facts from every source (for conflicts and the 6/24-month growth). */
  facts: Fact[];
  /** Chosen value per field (v_company_best_facts). */
  best: Fact[];
  settings: { key: string; value: number }[];
  edits: EditRow[];
  /** When Clay last answered: its values arrive after the lookup has returned. */
  clayFetchedAt: string | null;
  lookupCreatedAt: string | null;
}

const num = (v: unknown) => (v === null || v === undefined ? null : Number(v));

async function loadSessionRow(db: SupabaseClient, id: string): Promise<SessionRow | null> {
  const columns = "id, company_id, lookup_id, updated_at";
  const read = (cols: string) => db.from("calculator_sessions").select(cols).eq("id", id).maybeSingle();
  let { data, error } = await read(`${columns}, overrides`);
  // Before supabase/calculator-v2.sql has run there are no overrides to read.
  if (isMissingColumn(error)) ({ data, error } = await read(columns));
  if (error) console.error("Could not load the calculator:", error.message);
  const row = data as unknown as SessionRow | null;
  return row && { ...row, overrides: cleanOverrides(row.overrides) };
}

export async function loadSession(supabase: SupabaseClient, id: string): Promise<SessionData | null> {
  const session = await loadSessionRow(supabase, id);
  if (!session) return null;

  const companyId = session.company_id;
  const [company, inputs, facts, best, clay, settings, edits, lookup, logo] = await Promise.all([
    supabase.from("companies").select("id, name, domain, industry, hq_city, hq_country").eq("id", companyId).single(),
    supabase
      .from("v_session_inputs")
      .select("field_key, value_num, origin, note, source_fetched_at, source_value")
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
      .select("fetched_at")
      .eq("company_id", companyId)
      .eq("source", "clay")
      .order("fetched_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase.from("calculator_settings").select("key, value"),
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

  return {
    session,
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
    settings: (settings.data ?? []).map((r) => ({ key: r.key, value: Number(r.value) })),
    edits: (edits.data ?? []).map((r) => ({
      ...r,
      old_value: num(r.old_value),
      new_value: num(r.new_value),
      editor: one(r.editor),
    })) as EditRow[],
    clayFetchedAt: (clay.data?.fetched_at as string | undefined) ?? null,
    lookupCreatedAt: (lookup.data?.created_at as string | undefined) ?? null,
  };
}

/** The company's most recently used calculator, or null when it has none. */
export async function latestSessionId(db: SupabaseClient, companyId: string): Promise<string | null> {
  const { data } = await db
    .from("calculator_sessions")
    .select("id")
    .eq("company_id", companyId)
    .order("updated_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  return (data?.id as string | undefined) ?? null;
}

/**
 * Puts every value the sources found into the session's empty fields, including ones an AE cleared: a blank is
 * never more useful than a real figure. A field with a number in it is left alone.
 */
export async function fillFromSources(supabase: SupabaseClient, sessionId: string, userId: string): Promise<void> {
  const { data: session } = await supabase
    .from("calculator_sessions")
    .select("company_id")
    .eq("id", sessionId)
    .maybeSingle();
  if (!session) return;
  const [inputs, best] = await Promise.all([
    supabase.from("v_session_inputs").select("field_key, value_num").eq("session_id", sessionId),
    supabase.from("v_company_best_facts").select("field_key, value_num").eq("company_id", session.company_id),
  ]);
  const filled = new Set((inputs.data ?? []).filter((r) => r.value_num != null).map((r) => r.field_key as string));
  const missing = (best.data ?? []).filter((f) => f.value_num != null && !filled.has(f.field_key as string));
  await Promise.all(
    missing.map((f) => supabase.rpc("reset_input", { p_session: sessionId, p_field: f.field_key, p_user: userId })),
  );
}

/** Keeps only known setting keys with non-negative numbers, and per-department rates (-1 = same as the company). */
export function cleanOverrides(v: unknown): Record<string, number> {
  if (!v || typeof v !== "object" || Array.isArray(v)) return {};
  const out: Record<string, number> = {};
  for (const [k, x] of Object.entries(v as Record<string, unknown>)) {
    const n = Number(x);
    if (!Number.isFinite(n)) continue;
    if (RETIRED_SETTINGS.has(k)) continue;
    if (k in DEFAULT_SETTINGS && n >= 0) out[k] = n;
    else if (isDeptRateKey(k) && (n >= 0 || n === -1)) out[k] = n;
  }
  return out;
}
