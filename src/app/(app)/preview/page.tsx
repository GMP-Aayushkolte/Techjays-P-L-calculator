import { notFound } from "next/navigation";
import { DEFAULT_SETTINGS, SETTING_KIND, type SettingKey } from "@/lib/calculator";
import type { SessionData } from "@/lib/session-data";
import { Dashboard } from "@/components/dashboard/dashboard";

export const dynamic = "force-dynamic";

// Development only: the real calculator screens on made-up sample data, with no database and
// nothing saved, for building and testing the front end locally. Production answers 404.
export default function PreviewPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return <Dashboard initial={sample()} pending={[]} preview />;
}

function sample(): SessionData {
  const now = new Date().toISOString();
  const staff: Record<string, number> = {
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
  const fact = (k: string, v: number) => ({ field_key: k, value_num: v, source: "apollo" as const, fetched_at: now });
  const facts = [
    ...Object.entries(staff).map(([k, v]) => fact(k, v)),
    fact("dept_other", 900),
    fact("growth_6m_pct", 3.1),
    fact("growth_24m_pct", 11.4),
  ];
  return {
    session: {
      id: "00000000-0000-0000-0000-000000000000",
      company_id: "00000000-0000-0000-0000-000000000001",
      lookup_id: null,
      name: "Preview",
      pitch: "C2",
      project_name: null,
      areas: null,
      overrides: {},
      scenario: "base",
      price_usd: 350_000,
      status: "draft",
      created_at: now,
      updated_at: now,
    },
    company: {
      id: "00000000-0000-0000-0000-000000000001",
      name: "Sample Manufacturing Co (preview data)",
      domain: "example.com",
      linkedin_url: null,
      industry: "Manufacturing",
      hq_city: "Sample City",
      hq_country: "United States",
      last_enriched_at: now,
    },
    inputs: Object.entries(staff).map(([k, v]) => ({
      field_key: k,
      value_num: v,
      origin: "apollo",
      note: null,
      updated_at: now,
      source_fetched_at: now,
      source_value: v,
      differs_from_source: false,
    })),
    facts,
    best: facts,
    sources: [
      { source: "apollo", state: "ok", fetched_at: now, expires_at: null },
      { source: "clay", state: "none", fetched_at: null, expires_at: null },
      { source: "moldsets", state: "ok", fetched_at: now, expires_at: null },
    ],
    settings: (Object.keys(DEFAULT_SETTINGS) as SettingKey[]).map((key) => ({
      key,
      value: DEFAULT_SETTINGS[key],
      unit: null,
      source_note: SETTING_KIND[key] === "assumption" ? "Assumption" : "Fact",
      is_assumption: SETTING_KIND[key] === "assumption",
      updated_at: now,
    })),
    edits: [],
    lookupCreatedAt: now,
  };
}
