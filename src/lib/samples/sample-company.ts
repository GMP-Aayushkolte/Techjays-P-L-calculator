import type { SessionData } from "@/lib/session-data";
import type { SavedRow } from "@/lib/saved-case";

// Made-up company for the development previews (/preview and /share/preview), which need no database.

const NAME = "Sample Manufacturing Co";
const DOMAIN = "example.com";

const FIELDS = {
  total_employees: 6800,
  locations: 14,
  growth_12m_pct: 6.2,
  dept_sales: 420,
  dept_estimating: 35,
  dept_admin: 260,
  dept_finance: 180,
  dept_customer_service: 150,
  dept_hr: 90,
  dept_operations: 2400,
  dept_engineering: 300,
  dept_it: 120,
  dept_marketing: 60,
  dept_legal: 25,
  dept_management: 40,
};

export function sampleSession(): SessionData {
  const now = new Date().toISOString();
  const facts = Object.entries({ ...FIELDS, dept_other: 900, growth_6m_pct: 3.1, growth_24m_pct: 11.4 }).map(
    ([field_key, value_num]) => ({ field_key, value_num, source: "apollo" as const, fetched_at: now }),
  );
  return {
    session: { id: "preview", company_id: "preview", lookup_id: null, overrides: {}, updated_at: now },
    company: {
      id: "preview",
      name: `${NAME} (preview data)`,
      domain: DOMAIN,
      industry: "Manufacturing",
      hq_city: "Sample City",
      hq_country: "United States",
      logo_url: null,
    },
    inputs: Object.entries(FIELDS).map(([field_key, value]) => ({
      field_key,
      value_num: value,
      origin: "apollo",
      note: null,
      source_fetched_at: now,
      source_value: value,
    })),
    facts,
    best: facts,
    settings: [],
    edits: [],
    clayFetchedAt: null,
    lookupCreatedAt: now,
  };
}

export function sampleSavedCase(): SavedRow & { session_id: string } {
  return {
    session_id: "preview",
    inputs: {
      overrides: {},
      company: { name: NAME, domain: DOMAIN },
      fields: Object.entries(FIELDS).map(([field, value]) => ({ field, value, origin: "apollo" })),
    },
    settings: {},
    outputs: { version: 2 },
    computed_at: new Date().toISOString(),
  };
}
