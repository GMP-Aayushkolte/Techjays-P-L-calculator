"use client";
import { cn, fmt } from "@/lib/utils";
import { Swatch, inputTone, type Tone } from "./outcomes-panels";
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
  prospect: "Company data",
  ae: "entered by the AE",
  public: "public fact",
  techjays: "TechJays",
  assumption: "assumption",
  result: "result",
  final: "result",
  missing: "not found yet",
};

/** Page title: the company and what the page is. */
export function CalcHeader({ api }: { api: SessionApi }) {
  const c = api.data.company;
  const hq = [c.hq_city, c.hq_country].filter(Boolean).join(", ");
  return (
    <div>
      <p className="section-label">ROI business case</p>
      <h1 className="mt-1.5 font-heading text-3xl font-black tracking-tight text-ink">{c.name}</h1>
      <p className="mt-1 text-sm text-ink-muted">
        {[c.industry, hq].filter(Boolean).join(" · ")}
        {(c.industry || hq) && " · "}Year-1 and 3-year return, with every cost counted
      </p>
    </div>
  );
}

/** Heading for each part of the page, with a one-line note. */
export function SectionTitle({ title, note }: { title: string; note?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 border-b border-line pb-2">
      <h2 className="font-heading text-xl font-extrabold text-ink">{title}</h2>
      {note && <p className="text-xs text-ink-muted">{note}</p>}
    </div>
  );
}

/** The four facts the case starts from, coloured by source. */
export function FactTiles({ api }: { api: SessionApi }) {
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
      label: "Headcount growth, 1 year",
      tone: tone("growth_12m_pct"),
      note: SOURCE_TEXT[tone("growth_12m_pct")],
    },
    { value: fmt.usdShort(api.meta.price).replace("K", "k"), label: "TechJays price", tone: "assumption", note: "AE's quote" },
  ];
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {tiles.map((t) => (
        <div key={t.label} className={cn("rounded-card border-[1.5px] px-4 py-3", BORDER[t.tone])}>
          <p className="text-[11px] font-bold uppercase tracking-[0.1em] text-ink-muted">{t.label}</p>
          <p className="mt-1 font-heading text-2xl font-black text-ink tnum">{t.value}</p>
          <p className="mt-1 flex items-center gap-1.5 text-xs text-ink-muted">
            <Swatch tone={t.tone} />
            {t.note.replace(/^./, (x) => x.toUpperCase())}
          </p>
        </div>
      ))}
    </div>
  );
}
