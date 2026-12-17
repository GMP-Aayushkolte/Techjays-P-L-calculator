import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Keeps paid enrichment (Apollo, Clay, MoltSets and the AI staff count) for qualified lookups:
 * a work email, LinkedIn link or company website; a cap on lookups an hour across the app; and at most
 * one forced refresh per company every few minutes. Everything else is served from the per-company cache.
 */
const HOURLY_LIMIT = Number(process.env.LOOKUP_HOURLY_LIMIT) || 60;
const REFRESH_COOLDOWN_MS = 10 * 60_000;

/** True when the app has already run its hourly allowance of lookups. */
export async function overHourlyLimit(supabase: SupabaseClient): Promise<boolean> {
  const since = new Date(Date.now() - 3_600_000).toISOString();
  const { count, error } = await supabase
    .from("lookups")
    .select("id", { count: "exact", head: true })
    .gte("created_at", since);
  return !error && (count ?? 0) >= HOURLY_LIMIT;
}

/** A forced refresh is skipped (the cache answers) if the company was enriched in the last few minutes. */
export async function refreshAllowed(supabase: SupabaseClient, domain: string | null): Promise<boolean> {
  if (!domain) return true;
  const { data } = await supabase.from("companies").select("last_enriched_at").eq("domain", domain).maybeSingle();
  const at = data?.last_enriched_at ? new Date(data.last_enriched_at as string).getTime() : 0;
  return Date.now() - at > REFRESH_COOLDOWN_MS;
}
