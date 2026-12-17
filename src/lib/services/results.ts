import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { loadSession, type SessionData } from "@/lib/session-data";
import { COUNTED_AREAS, calculate, costToday, resolveSettings, type CalcResult, type Inputs } from "@/lib/calculator";

export interface SavedResult {
  resultId: string;
  computedAt: string;
  sharePath: string;
  session: SessionData;
  outputs: CalcResult;
  /** The headline numbers, for emails and the CRM. */
  totals: { costToday: number; savedByAi: number; hoursBack: number; costPerHour: number };
}

/**
 * Saves a snapshot of a calculator to calculator_results, recomputed from the stored inputs so a saved
 * CXO summary always matches the database. `share` freezes the session (refresh_open_sessions only
 * touches drafts). Returns null when the session doesn't exist, or the database error.
 */
export async function saveResult(
  supabase: SupabaseClient,
  sessionId: string,
  share: boolean,
): Promise<SavedResult | { error: string } | null> {
  const data = await loadSession(supabase, sessionId);
  if (!data) return null;

  const inputs: Inputs = Object.fromEntries(data.inputs.map((i) => [i.field_key, i.value_num]));
  const settings = { ...resolveSettings(data.settings), ...data.session.overrides };
  const outputs = calculate({
    inputs,
    origins: Object.fromEntries(data.inputs.map((i) => [i.field_key, i.origin])),
    settings,
    areas: COUNTED_AREAS,
    scenario: "base",
  });

  const { data: saved, error } = await supabase
    .from("calculator_results")
    .insert({
      session_id: sessionId,
      inputs: {
        pitch: data.session.pitch,
        project_name: data.session.project_name,
        overrides: data.session.overrides,
        areas: COUNTED_AREAS,
        scenario: "base",
        company: { name: data.company.name, domain: data.company.domain, logo_url: data.company.logo_url },
        fields: data.inputs.map((i) => ({ field: i.field_key, value: i.value_num, origin: i.origin, note: i.note })),
      },
      settings,
      outputs,
    })
    .select("id, computed_at")
    .single();
  if (error) return { error: error.message };

  if (share) await supabase.from("calculator_sessions").update({ status: "shared" }).eq("id", sessionId);

  const live = outputs.rows.filter((x) => x.inPitch && x.kind === "hours" && x.basis !== "missing");
  return {
    resultId: saved.id,
    computedAt: saved.computed_at,
    sharePath: `/share/${saved.id}`,
    session: data,
    outputs,
    totals: {
      costToday: live.reduce((a, x) => a + costToday(x, outputs), 0),
      savedByAi: outputs.costSavings,
      hoursBack: live.reduce((a, x) => a + x.hoursSaved * x.capFactor, 0),
      costPerHour: outputs.costPerHour,
    },
  };
}
