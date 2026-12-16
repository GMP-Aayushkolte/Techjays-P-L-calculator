import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { COUNTED_AREAS, DEFAULT_SETTINGS, calculate, type Inputs, type Settings } from "@/lib/calculator";
import {
  CalcSteps,
  CostPerEmployeeStep,
  Legend,
} from "@/components/dashboard/outcomes-panels";
import { inputTone, type Tone } from "@/components/dashboard/tones";
import { TechJaysLogo } from "@/components/brand/logos";
import { PrintButton } from "@/components/cxo/print-button";
import { CxoDeck, deckFont } from "@/components/cxo/cxo-deck";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Business case · TechJays ValueSight", robots: { index: false, follow: false } };

type Meta = {
  price_usd: number | null;
  overrides?: Record<string, number>;
  company: { name: string; domain: string | null };
  fields?: { field: string; value: number | null; origin: string | null }[];
};


// CXO view of a saved business case: the answer first, the maths in the appendix.
export default async function SharePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  // Development only: /share/preview shows the page on sample data, without the database.
  const preview = id === "preview" && process.env.NODE_ENV !== "production";
  if (!preview && !/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const data = preview
    ? previewResult()
    : (
        await createAdminClient()
          .from("calculator_results")
          .select("id, session_id, inputs, settings, outputs, computed_at")
          .eq("id", id)
          .maybeSingle()
      ).data;
  if (!data) notFound();

  const meta = data.inputs as Meta;
  const saved = data.outputs as { version?: number };
  const company = meta.company.name;
  const date = new Date(data.computed_at).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });

  if (saved.version !== 2 || !meta.fields) {
    return (
      <Shell company={company} date={date}>
        <section className="card text-sm text-ink">
          This business case was saved with an earlier version of the calculator.{" "}
          <Link href={`/sessions/${data.session_id}`} className="font-semibold text-accent-ink hover:underline">
            Open the calculator
          </Link>{" "}
          and click CXO summary again.
        </section>
      </Shell>
    );
  }

  // Recompute from the saved inputs exactly as the calculator does, so the slides match it number for number.
  const values: Inputs = Object.fromEntries(meta.fields.map((f) => [f.field, f.value]));
  const settings: Settings = { ...DEFAULT_SETTINGS, ...(data.settings as Partial<Settings>), ...(meta.overrides ?? {}) };
  const origins = Object.fromEntries(meta.fields.map((f) => [f.field, f.origin]));
  const r = calculate({ inputs: values, origins, settings, areas: COUNTED_AREAS, scenario: "base", price: 0 });
  const staffTone: Record<string, Tone> = Object.fromEntries(
    meta.fields.filter((f) => f.field.startsWith("dept_")).map((f) => [f.field, inputTone(f.origin, f.value)]),
  );

  const empty = r.annualValue <= 0;

  if (empty) {
    return (
      <Shell company={company} date={date}>
        <section className="card text-sm text-ink">
          This business case has no value yet: the staff numbers were missing when it was saved.{" "}
          <Link href={`/sessions/${data.session_id}`} className="font-semibold text-accent-ink hover:underline">
            Open the calculator
          </Link>{" "}
          to fill them in.
        </section>
      </Shell>
    );
  }

  return (
    <Shell company={company} date={date}>
      <CxoDeck company={company} r={r} settings={settings} />

      {/* Appendix */}
      <details className="print-break group rounded-[28px] bg-white p-6 shadow-[0_10px_40px_rgb(60_70_160/0.06)] md:p-8">
        <summary className="cursor-pointer list-none text-2xl font-bold text-deck-ink">
          <span className="no-print mr-2 inline-block text-deck-blue transition group-open:rotate-90">›</span>
          Appendix: <span className="text-deck-blue">how every number is calculated</span>
        </summary>
        <div className="mt-5 space-y-3">
          <Legend />
          <CalcSteps r={r} staffTone={staffTone} scenario="base" />
          <CostPerEmployeeStep r={r} />
        </div>
      </details>
    </Shell>
  );
}

function Shell({ company, date, children }: { company: string; date: string; children: React.ReactNode }) {
  return (
    <div className={cn(deckFont.variable, "deck flex min-h-screen flex-col bg-deck-page font-sans text-deck-ink")}>
      {/* The deck is light only: a dark-theme preference from the calculator does not apply here. */}
      <script dangerouslySetInnerHTML={{ __html: "document.documentElement.classList.remove('dark')" }} />
      <header>
        <div className="mx-auto flex max-w-[1240px] flex-wrap items-center gap-4 px-5 pb-2 pt-7 md:px-8">
          <div>
            <TechJaysLogo variant="dark" className="h-8 [filter:brightness(0)]" />
            <p className="mt-1 pl-[46px] text-[11px] font-medium text-deck-ink">The AI Reimagination Company</p>
          </div>
          <div className="ml-auto flex items-center gap-4">
            <span className="text-sm text-deck-ink/70">
              Business case for <strong className="font-semibold text-deck-ink">{company}</strong> · {date}
            </span>
            <PrintButton tone="light" />
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-[1240px] flex-1 space-y-6 px-5 py-6 md:px-8 md:py-8">{children}</main>
      <footer>
        <div className="mx-auto flex max-w-[1240px] flex-wrap items-center justify-between gap-3 px-5 py-6 text-xs text-deck-ink/60 md:px-8">
          <span>Prepared by TechJays for {company} · Confidential</span>
          <p className="max-w-2xl font-semibold text-deck-ink/70 md:text-right">Disclaimer: These are estimates based on past projects. Final numbers will follow once the full scope is defined.</p>
        </div>
      </footer>
    </div>
  );
}


/** Sample saved result for the development preview (/share/preview). Made-up numbers. */
function previewResult() {
  const staff: Record<string, number> = {
    total_employees: 6800, locations: 14, growth_12m_pct: 6.2, dept_sales: 420, dept_estimating: 35, dept_admin: 260,
    dept_finance: 180, dept_customer_service: 150, dept_hr: 90, dept_operations: 2400, dept_engineering: 300, dept_it: 120,
    dept_marketing: 60, dept_legal: 25, dept_management: 40,
  };
  return {
    id: "preview",
    session_id: "00000000-0000-0000-0000-000000000000",
    inputs: {
      price_usd: 350_000,
      overrides: {},
      company: { name: "Sample Manufacturing Co", domain: "example.com" },
      fields: Object.entries(staff).map(([field, value]) => ({ field, value, origin: "apollo" })),
    },
    settings: {},
    outputs: { version: 2 },
    computed_at: new Date().toISOString(),
  };
}
