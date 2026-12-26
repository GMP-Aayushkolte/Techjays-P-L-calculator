import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { calculate, resolveSettings, type CalcResult, type Inputs } from "@/lib/calculator";
import { loadCountryMix } from "@/lib/country-mix";
import { withPeopleRates } from "@/lib/regions";
import { loadSession } from "@/lib/session-data";

interface SavedResult {
  resultId: string;
  company: string;
  outputs: CalcResult;
}

/**
 * Saves a snapshot of a calculator to calculator_results, recomputed from the stored inputs so a saved
 * CXO summary always matches the database. `share` freezes the session (refresh_open_sessions only
 * touches drafts).
 */
export async function saveResult(
  supabase: SupabaseClient,
  sessionId: string,
  share: boolean,
): Promise<SavedResult | { error: string }> {
  const data = await loadSession(supabase, sessionId);
  if (!data) return { error: "Session not found." };

  const inputs: Inputs = Object.fromEntries(data.inputs.map((i) => [i.field_key, i.value_num]));
  // The same settings the dashboard uses: rates from where the employees work, under the AE's own changes.
  const mix = await loadCountryMix(supabase, data.company.id);
  const settings = withPeopleRates(resolveSettings(data.settings), data.session.overrides, mix);
  const outputs = calculate({
    inputs,
    origins: Object.fromEntries(data.inputs.map((i) => [i.field_key, i.origin])),
    settings,
  });

  const { data: saved, error } = await supabase
    .from("calculator_results")
    .insert({
      session_id: sessionId,
      inputs: {
        overrides: data.session.overrides,
        company: { name: data.company.name, domain: data.company.domain, logo_url: data.company.logo_url },
        fields: data.inputs.map((i) => ({ field: i.field_key, value: i.value_num, origin: i.origin, note: i.note })),
      },
      settings,
      outputs,
    })
    .select("id")
    .single();
  if (error) return { error: error.message };

  if (share) await supabase.from("calculator_sessions").update({ status: "shared" }).eq("id", sessionId);

  return { resultId: saved.id, company: data.company.name, outputs };
}
