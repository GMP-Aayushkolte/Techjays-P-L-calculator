import { notFound } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { PITCHES } from "@/lib/fields";
import { USE_CASES } from "@/lib/calculator";
import type { CalcResult } from "@/lib/calculator";
import { KpiRow, OutputsTable, PnlTable } from "@/components/dashboard/outcomes-panels";
import { fmt } from "@/lib/utils";

export const dynamic = "force-dynamic";

// Read-only view of a saved result, exactly as it was when the AE clicked Share.
export default async function SharePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const supabase = createAdminClient();
  const { data } = await supabase.from("calculator_results").select("id, session_id, inputs, outputs, computed_at").eq("id", id).maybeSingle();
  if (!data) notFound();
  const r = data.outputs as CalcResult;
  const meta = data.inputs as {
    pitch: string;
    project_name?: string | null;
    areas?: string[];
    scenario: string;
    price_usd: number;
    company: { name: string; domain: string | null };
  };
  const pitch = PITCHES.find((p) => p.key === meta.pitch);
  const project = meta.project_name || (meta.areas ? "Project" : pitch ? `${pitch.key} ${pitch.name}` : meta.pitch);
  const areaNames = meta.areas?.map((a) => USE_CASES.find((u) => u.id === a)?.name).filter(Boolean);

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <p className="section-label">Business case · saved {new Date(data.computed_at).toLocaleDateString()}</p>
        <h1 className="mt-1 font-heading text-3xl font-bold text-ink">{meta.company.name}</h1>
        <p className="mt-1 text-sm text-ink-muted">
          {project} · <span className="capitalize">{meta.scenario}</span> scenario · TechJays price {fmt.usd(meta.price_usd)}
        </p>
        {areaNames && areaNames.length > 0 && <p className="mt-1 text-sm text-ink-muted">Covers: {areaNames.join(", ")}</p>}
      </div>
      <section className="overflow-hidden rounded-card border border-line bg-card shadow-card">
        <div className="h-1 bg-accent" aria-hidden />
        <div className="p-6">
          <p className="section-label">3-year net value · hard savings</p>
          <p className="mt-2 font-heading text-5xl font-extrabold text-ink tnum md:text-6xl">{fmt.usd(r.netValue3y)}</p>
          <p className="mt-3 text-sm text-ink-muted">
            With revenue upside <strong className="text-good tnum">{fmt.usd(r.netValue3yWithUpside)}</strong>
          </p>
        </div>
      </section>
      <KpiRow r={r} />
      <PnlTable r={r} />
      <OutputsTable r={r} />
    </div>
  );
}
