import "server-only";
import { createClient as createSupabaseClient, type SupabaseClient } from "@supabase/supabase-js";

let cached: SupabaseClient | null = null;

/**
 * Server-only Supabase client using the project's secret key. Every read and write goes through here and bypasses
 * RLS, so check the caller first (requireUser, requirePageUser). Never import this from a client component, and
 * never prefix the key with NEXT_PUBLIC_.
 */
export function createAdminClient(): SupabaseClient {
  if (cached) return cached;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  const missing = [!url && "NEXT_PUBLIC_SUPABASE_URL", !key && "SUPABASE_SECRET_KEY"].filter(Boolean);
  if (missing.length) {
    throw new Error(`Missing on the server: ${missing.join(", ")}. Check the variable's scopes include Functions and Runtime.`);
  }
  cached = createSupabaseClient(url!, key!, { auth: { persistSession: false, autoRefreshToken: false } });
  return cached;
}
