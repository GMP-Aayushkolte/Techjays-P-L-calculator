import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { makePass, readPass } from "@/lib/count-pass";
import { buildCount, type CountResult } from "@/lib/people-count";

/** "TJ Workflow 40 - Calculator People Count" in the Techjays n8n. Not a secret: it only acts on a valid pass. */
const COUNT_URL = process.env.STAFF_COUNT_URL || "https://n8n-amwk7-u80101.vm.elestio.app/webhook/techjays-staff-count";
const REPEAT_MS = 5 * 60_000;
const started = new Map<string, number>();
const key = () => process.env.SUPABASE_SECRET_KEY ?? "";

/** When the company's newest full staff count was saved, or null. */
async function lastCount(db: SupabaseClient, companyId: string): Promise<string | null> {
  const { data } = await db
    .from("source_snapshots")
    .select("fetched_at")
    .eq("company_id", companyId)
    .eq("source", "apollo")
    .eq("endpoint", "people/departments")
    .eq("state", "ok")
    .order("fetched_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  return (data?.fetched_at as string | undefined) ?? null;
}

/** Starts a people count for a calculator's company, unless it already has one. Returns what went wrong, or null. */
export async function startCount(db: SupabaseClient, sessionId: string): Promise<string | null> {
  const { data } = await db.from("calculator_sessions").select("company_id").eq("id", sessionId).maybeSingle();
  const companyId = data?.company_id as string | undefined;
  if (!companyId) return "Calculator not found.";
  if (await lastCount(db, companyId)) return null;
  if (Date.now() - (started.get(companyId) ?? 0) < REPEAT_MS) return null;
  started.set(companyId, Date.now());
  try {
    const res = await fetch(COUNT_URL, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ pass: makePass(companyId, key()) }),
      signal: AbortSignal.timeout(8_000),
      cache: "no-store",
    });
    if (res.ok) return null;
    console.error("People count did not start:", res.status);
  } catch (e) {
    console.error("People count did not start:", (e as Error).message);
  }
  started.delete(companyId);
  return "The people count could not start. Try again in a minute.";
}

/** The website to count for a valid pass, or null. */
export async function domainFor(db: SupabaseClient, pass: unknown): Promise<string | null> {
  const p = readPass(pass, key());
  if (!p) return null;
  const { data } = await db.from("companies").select("domain").eq("id", p.companyId).maybeSingle();
  return (data?.domain as string | undefined) || null;
}

/** Saves a finished count. A count saved by the lookup workflow in the meantime has more sources, so it wins. */
export async function saveCount(db: SupabaseClient, pass: unknown, result: CountResult): Promise<string> {
  const p = readPass(pass, key());
  if (!p) throw new Error("This pass is not valid.");
  const last = await lastCount(db, p.companyId);
  if (last && new Date(last).getTime() > p.madeAt) return "skipped: a newer count is already saved";
  const { data: held } = await db
    .from("v_company_best_facts")
    .select("field_key, value_num")
    .eq("company_id", p.companyId)
    .like("field_key", "dept_%");
  const known = Object.fromEntries(
    (held ?? []).filter((f) => f.value_num != null).map((f) => [f.field_key as string, Number(f.value_num)]),
  );
  const { raw, facts } = buildCount(result, known);
  await callFunction(db, "ingest_facts", {
    company: p.companyId,
    lookup: null,
    source: "apollo",
    endpoint: "people/departments",
    facts,
    rest: raw,
  });
  await callFunction(db, "refresh_open_sessions", { rest: p.companyId });
  return "saved";
}

let spec: Promise<Record<string, string[]>> | null = null;

/** Argument names of the database's functions, from the API's own description of itself. */
function functionArgs(): Promise<Record<string, string[]>> {
  spec ??= fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/rest/v1/`, {
    headers: { apikey: key(), authorization: `Bearer ${key()}`, accept: "application/openapi+json" },
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  })
    .then(async (r) => {
      if (!r.ok) throw new Error(`The database did not describe its functions (HTTP ${r.status}).`);
      const paths = ((await r.json()) as { paths?: Record<string, unknown> }).paths ?? {};
      type Post = { post?: { parameters?: { in?: string; schema?: { properties?: Record<string, unknown> } }[] } };
      return Object.fromEntries(
        Object.entries(paths)
          .filter(([path]) => path.startsWith("/rpc/"))
          .map(([path, v]) => {
            const body = (v as Post).post?.parameters?.find((x) => x.in === "body");
            return [path.slice(5), Object.keys(body?.schema?.properties ?? {})];
          }),
      );
    })
    .catch((e) => {
      spec = null;
      throw e;
    });
  return spec;
}

/**
 * Calls a database function whose argument names are not in this repo (it was set up in Supabase by hand).
 * Each value goes to the argument whose name contains its key; `rest` goes to the one left over.
 */
async function callFunction(db: SupabaseClient, name: string, values: Record<string, unknown>) {
  const names = (await functionArgs())[name] ?? [];
  const left = new Set(names);
  const args: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(values)) {
    if (k === "rest") continue;
    const hits = [...left].filter((n) => n.includes(k));
    if (hits.length !== 1) throw new Error(`${name}: no single argument for ${k} in (${names.join(", ")}).`);
    args[hits[0]] = v;
    left.delete(hits[0]);
  }
  if (left.size !== 1) throw new Error(`${name}: unexpected arguments (${names.join(", ")}).`);
  args[[...left][0]] = values.rest;
  const { error } = await db.rpc(name, args);
  if (error) throw new Error(`${name}: ${error.message}`);
}
