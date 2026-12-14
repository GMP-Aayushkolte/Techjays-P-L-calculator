"use client";
import { cn, fmt } from "@/lib/utils";
import { Legend, Swatch, inputTone, type Tone } from "./outcomes-panels";
import type { SessionApi } from "./use-session";

const BORDER: Record<Tone, string> = {
  prospect: "border-blue-500 bg-blue-50/60 dark:bg-blue-950/30",
  ae: "border-dashed border-blue-500 bg-card",
  public: "border-emerald-300 bg-emerald-50/60",
  techjays: "border-violet-300 bg-violet-50/60",
  assumption: "border-dashed border-orange-400 bg-orange-50/70 dark:bg-orange-950/30",
  result: "border-tj-navy bg-card",
  final: "border-rose-500 bg-card",
  missing: "border-dashed border-ink-muted/50 bg-card",
};

const SOURCE_TEXT: Record<Tone, string> = {
  prospect: "Apollo / Clay",
  ae: "entered by the AE",
  public: "public fact",
  techjays: "TechJays",
  assumption: "assumption",
  result: "result",
  final: "result",
  missing: "not found yet",
};

/** Title, the four facts the case starts from, and the colour legend. */
export function CalcHeader({ api, onProject }: { api: SessionApi; onProject: () => void }) {
  const company = api.data.company.name;
  const project = api.meta.projectName || "Unnamed project";
  const tone = (field: string): Tone => {
    if (api.drafts[field] !== undefined) return api.drafts[field] == null ? "missing" : "ae";
    const i = api.data.inputs.find((x) => x.field_key === field);
    return inputTone(i?.origin, i?.value_num);
  };
  const growth = api.inputs.growth_12m_pct;
  const tiles: { value: string; label: string; tone: Tone; note: string }[] = [
    { value: fmt.int(api.inputs.total_employees), label: "Total employees", tone: tone("total_employees"), note: SOURCE_TEXT[tone("total_employees")] },
    { value: fmt.int(api.inputs.locations), label: "Locations", tone: tone("locations"), note: SOURCE_TEXT[tone("locations")] },
    {
      value: growth == null ? "–" : `${fmt.one(growth)}%`,
      label: "1-year headcount growth",
      tone: tone("growth_12m_pct"),
      note: SOURCE_TEXT[tone("growth_12m_pct")],
    },
    { value: fmt.usdShort(api.meta.price).replace("K", "k"), label: "TechJays price", tone: "assumption", note: "AE's quote" },
  ];

  return (
    <section className="space-y-3">
      <div>
        <h1 className="font-heading text-2xl font-extrabold text-ink">
          {company}: how the{" "}
          <button type="button" onClick={onProject} className="underline decoration-accent decoration-2 underline-offset-4 hover:text-accent-ink" title="Change project">
            {project}
          </button>{" "}
          ROI is calculated
        </h1>
        <p className="mt-1 text-xs text-ink-muted">
          Every number in every formula is coloured by where it comes from. Orange dashed numbers are assumptions still to be replaced with facts.
          Team sizes come from real department counts, with no percentage split.
        </p>
      </div>
      <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
        {tiles.map((t) => (
          <div key={t.label} className={cn("rounded-card border-2 px-4 py-2.5", BORDER[t.tone])}>
            <p className="font-heading text-xl font-extrabold text-ink tnum">{t.value}</p>
            <p className="mt-0.5 flex items-center gap-1.5 text-xs text-ink-muted">
              <Swatch tone={t.tone} />
              {t.label} · {t.note}
            </p>
          </div>
        ))}
      </div>
      <Legend />
    </section>
  );
}
