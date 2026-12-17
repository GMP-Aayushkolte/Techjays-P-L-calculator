import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { FIELD_LABEL } from "@/lib/fields";
import { rateLabel } from "@/lib/regions";
import { escapeHtml } from "./email";
import { syncToHubSpot, type CrmUpdate } from "./hubspot";
import type { SavedResult } from "./results";

/**
 * Usage tracking. Every event is stored in usage_events (supabase/usage-events.sql): what happened, when,
 * and for which calculator or CXO summary. No cookies, IP addresses or browser fingerprints; the only
 * personal data is the address a summary was emailed to and the sender's name, if they gave one.
 * Events that matter to sales are also written to the company in HubSpot (see hubspot.ts).
 */
export const CLIENT_EVENTS = ["calculator_opened", "cxo_opened", "cxo_viewed", "time_spent", "click"] as const;
export type UsageEvent = (typeof CLIENT_EVENTS)[number] | "result_saved" | "cxo_shared" | "cxo_emailed";

const LABEL: Record<UsageEvent, string> = {
  calculator_opened: "Calculator opened",
  cxo_opened: "CXO summary opened in the calculator",
  cxo_viewed: "Shared CXO summary viewed",
  time_spent: "Time spent",
  click: "Click",
  result_saved: "Calculator saved",
  cxo_shared: "CXO summary created",
  cxo_emailed: "CXO summary emailed",
};
/** Only these reach HubSpot; time and clicks stay in the database, so the CRM isn't flooded. */
const TO_CRM = new Set<UsageEvent>(["calculator_opened", "cxo_viewed", "result_saved", "cxo_shared", "cxo_emailed"]);

interface EventInput {
  event: UsageEvent;
  sessionId?: string | null;
  resultId?: string | null;
  saved?: SavedResult;
  recipient?: string | null;
  sender?: string | null;
  ms?: number | null;
  label?: string | null;
  /** Site origin, for links written to the CRM. */
  origin?: string | null;
}

export async function recordEvent(supabase: SupabaseClient, e: EventInput): Promise<void> {
  try {
    let sessionId = e.sessionId ?? null;
    const resultId = e.resultId ?? e.saved?.resultId ?? null;
    if (!sessionId && resultId) {
      const { data } = await supabase.from("calculator_results").select("session_id").eq("id", resultId).maybeSingle();
      sessionId = (data?.session_id as string | undefined) ?? null;
    }
    const ctx = sessionId ? await context(supabase, sessionId) : null;

    const { data: row } = await supabase
      .from("usage_events")
      .insert({
        event: e.event,
        session_id: sessionId,
        result_id: resultId,
        company_id: ctx?.companyId ?? null,
        recipient_email: e.recipient ?? null,
        meta: { ms: e.ms ?? undefined, label: e.label ?? undefined, sender: e.sender ?? undefined },
      })
      .select("id")
      .maybeSingle();

    if (!TO_CRM.has(e.event) || !ctx?.domain) return;
    const status = await Promise.race([
      syncToHubSpot(crmUpdate(e, ctx)).catch((err: Error) => `error: ${err.message}`),
      new Promise<string>((r) => setTimeout(() => r("error: timed out"), 9_000)),
    ]);
    if (row?.id)
      await supabase
        .from("usage_events")
        .update({
          meta: { ms: e.ms ?? undefined, label: e.label ?? undefined, sender: e.sender ?? undefined, hubspot: status },
        })
        .eq("id", row.id);
  } catch {
    // Tracking must never break the calculator.
  }
}

async function context(supabase: SupabaseClient, sessionId: string) {
  const { data } = await supabase
    .from("calculator_sessions")
    .select("company_id, lookup_id, company:companies(domain, name)")
    .eq("id", sessionId)
    .maybeSingle();
  if (!data) return null;
  const company = data.company as unknown as { domain: string | null; name: string } | null;
  let contactEmail: string | null = null;
  if (data.lookup_id) {
    const { data: l } = await supabase
      .from("lookups")
      .select("resolved_person_id")
      .eq("id", data.lookup_id)
      .maybeSingle();
    if (l?.resolved_person_id) {
      const { data: p } = await supabase.from("people").select("email").eq("id", l.resolved_person_id).maybeSingle();
      contactEmail = (p?.email as string | null | undefined) ?? null;
    }
  }
  return { companyId: data.company_id as string, domain: company?.domain ?? null, contactEmail };
}

const usd = (v: number) => `$${Math.round(v).toLocaleString("en-US")}`;

function crmUpdate(e: EventInput, ctx: { domain: string | null; contactEmail: string | null }): CrmUpdate {
  const properties: CrmUpdate["properties"] = {
    valuesight_last_event: LABEL[e.event] + (e.recipient ? ` to ${e.recipient}` : ""),
    valuesight_last_activity_at: new Date().toISOString(),
  };
  let note: string | undefined;
  const s = e.saved;
  if (s) {
    const link = e.origin ? `${e.origin}${s.sharePath}` : s.sharePath;
    Object.assign(properties, {
      valuesight_cost_today: Math.round(s.totals.costToday),
      valuesight_saved_by_ai: Math.round(s.totals.savedByAi),
      valuesight_hours_given_back: Math.round(s.totals.hoursBack),
      valuesight_cost_per_hour: s.totals.costPerHour,
      valuesight_cxo_link: link,
    });
    const inputs = s.session.inputs
      .filter((i) => i.value_num != null)
      .map(
        (i) =>
          `<li>${escapeHtml(FIELD_LABEL[i.field_key] ?? i.field_key)}: ${i.value_num!.toLocaleString("en-US")}${i.origin === "manual" ? " (entered by the AE)" : ""}</li>`,
      )
      .join("");
    note =
      `<p><strong>ValueSight: ${escapeHtml(LABEL[e.event])}${e.recipient ? ` to ${escapeHtml(e.recipient)}` : ""}</strong></p>` +
      `<p>Cost of the work today ${usd(s.totals.costToday)} a year · saved by AI ${usd(s.totals.savedByAi)} a year · ` +
      `${Math.round(s.totals.hoursBack).toLocaleString("en-US")} hours given back · ${escapeHtml(rateLabel(s.totals.costPerHour))}</p>` +
      `<p>Inputs:</p><ul>${inputs}</ul><p><a href="${escapeHtml(link)}">Open the CXO summary</a></p>`;
  }
  if (e.event === "cxo_emailed" && e.recipient) properties.valuesight_shared_with = e.recipient;
  return { domain: ctx.domain!, contactEmail: ctx.contactEmail, properties, note };
}
