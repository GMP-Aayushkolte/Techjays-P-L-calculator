import { notFound } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { PITCHES } from "@/lib/fields";
import { USE_CASES } from "@/lib/calculator";
import type { CalcResult } from "@/lib/calculator";
import Link from "next/link";
import {
  AreaSteps,
  CostPerEmployeeStep,
  Footnotes,
  Legend,
  PnlStep,
  ResultCards,
  RoiStep,
  inputTone,
  staffSummary,
  type Tone,
} from "@/components/dashboard/outcomes-panels";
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
    fields?: { field: string; value: number | null; origin: string | null }[];
  };
  const pitch = PITCHES.find((p) => p.key === meta.pitch);
  const project = meta.project_name || (meta.areas ? "Project" : pitch ? `${pitch.key} ${pitch.name}` : meta.pitch);
  const fields = meta.fields ?? [];
  const values = Object.fromEntries(fields.map((f) => [f.field, f.value]));
  const staffTone: Record<string, Tone> = Object.fromEntries(
    fields.filter((f) => f.field.startsWith("dept_")).map((f) => [f.field, inputTone(f.origin, f.value)]),
  );
  const steps = r.version === 2 ? r.rows.filter((x) => x.inPitch).length : 0;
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
      {r.version === 2 ? (
        <>
          <Legend />
          <ResultCards r={r} />
          <AreaSteps r={r} staffTone={staffTone} scenario={meta.scenario} />
          <PnlStep r={r} n={steps + 2} />
          <RoiStep r={r} n={steps + 3} />
          <CostPerEmployeeStep r={r} n={steps + 4} />
          <Footnotes r={r} company={meta.company.name} staffLine={staffSummary(values)} />
        </>
      ) : (
        <section className="card text-sm text-ink">
          This business case was saved with an earlier version of the calculator, which used different maths.{" "}
          <Link href={`/sessions/${data.session_id}`} className="font-semibold text-accent-ink hover:underline">
            Open the calculator
          </Link>{" "}
          to see it with the current maths, then share it again.
        </section>
      )}
    </div>
  );
}
