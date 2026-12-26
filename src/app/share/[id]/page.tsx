import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { openSavedCase } from "@/lib/saved-case";
import { CostPerEmployeeStep } from "@/components/dashboard/cost-per-employee";
import { HoursTable } from "@/components/dashboard/hours-table";
import { Legend } from "@/components/dashboard/legend";
import { isUuid } from "@/lib/http";
import { sampleSavedCase } from "@/lib/samples/sample-company";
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
  if (!preview && !isUuid(id)) notFound();
  const data = preview
    ? sampleSavedCase()
    : (
        await createAdminClient()
          .from("calculator_results")
          .select("session_id, inputs, settings, outputs, computed_at")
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
  if (r.costSavings <= 0) {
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
          <HoursTable r={r} staffTone={staffTone} />
          <CostPerEmployeeStep r={r} />
        </div>
      </details>
    </DeckShell>
  );
}
