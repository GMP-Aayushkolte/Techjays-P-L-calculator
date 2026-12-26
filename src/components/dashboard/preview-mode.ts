import type { CountryMix } from "@/lib/regions";
import type { SessionData } from "@/lib/session-data";

// The local preview (/preview, development only) runs the dashboard without a server or database.

/** Sample countries, so rates from employee locations can be seen without a lookup. */
export const PREVIEW_MIX: CountryMix = {
  countries: {
    dept_finance: { India: 21, "United States": 4 },
    dept_customer_service: { Philippines: 14, "United States": 3 },
    dept_sales: { "United States": 3 },
  },
  companyCountries: {},
};

/** The preview's stand-in for the server: the same change the API would make, in memory. */
export function applyLocally(d: SessionData, body: Record<string, unknown>): SessionData {
  if (body.action === "edit" || body.action === "reset") {
    const field = String(body.field);
    const best = d.best.find((b) => b.field_key === field);
    const value = body.action === "edit" ? (body.value as number | null) : (best?.value_num ?? null);
    const origin = body.action === "edit" ? "manual" : (best?.source ?? "default");
    const row = {
      field_key: field,
      value_num: value,
      origin,
      note: null,
      source_fetched_at: null,
      source_value: best?.value_num ?? null,
    } as SessionData["inputs"][number];
    const inputs = d.inputs.some((i) => i.field_key === field)
      ? d.inputs.map((i) => (i.field_key === field ? { ...i, ...row } : i))
      : [...d.inputs, row];
    return { ...d, inputs };
  }
  return { ...d, session: { ...d.session, overrides: (body.overrides ?? {}) as Record<string, number> } };
}
