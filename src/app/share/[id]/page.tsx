import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { openSavedCase } from "@/lib/saved-case";
import { CalcSteps, CostPerEmployeeStep, Legend } from "@/components/dashboard/outcomes-panels";
import { DeckShell } from "@/components/cxo/deck-shell";
import { CxoDeck } from "@/components/cxo/cxo-deck";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Business case · Techjays ValueSight",
  robots: { index: false, follow: false },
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

  const saved = openSavedCase(data);
  const { date } = saved;
  const company = saved.company.name;

  if (!saved.figures) {
    return (
      <DeckShell company={company} date={date}>
        <section className="card text-sm text-ink">
          This business case was saved with an earlier version of the calculator.{" "}
          <Link href={`/sessions/${data.session_id}`} className="font-semibold text-accent-ink hover:underline">
            Open the calculator
          </Link>{" "}
          and click CXO summary again.
        </section>
      </DeckShell>
    );
  }

  const { r, settings, staffTone } = saved.figures;
  const empty = r.annualValue <= 0;

  if (empty) {
    return (
      <DeckShell company={company} date={date}>
        <section className="card text-sm text-ink">
          This business case has no value yet: the staff numbers were missing when it was saved.{" "}
          <Link href={`/sessions/${data.session_id}`} className="font-semibold text-accent-ink hover:underline">
            Open the calculator
          </Link>{" "}
          to fill them in.
        </section>
      </DeckShell>
    );
  }

  return (
    <DeckShell company={company} date={date}>
      <CxoDeck
        company={company}
        domain={saved.company.domain}
        logoUrl={saved.company.logo_url ?? null}
        r={r}
        settings={settings}
      />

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
    </DeckShell>
  );
}

/** Sample saved result for the development preview (/share/preview). Made-up numbers. */
function previewResult() {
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
  return {
    id: "preview",
    session_id: "00000000-0000-0000-0000-000000000000",
    inputs: {
      overrides: {},
      company: { name: "Sample Manufacturing Co", domain: "example.com" },
      fields: Object.entries(staff).map(([field, value]) => ({ field, value, origin: "apollo" })),
    },
    settings: {},
    outputs: { version: 2 },
    computed_at: new Date().toISOString(),
  };
}
