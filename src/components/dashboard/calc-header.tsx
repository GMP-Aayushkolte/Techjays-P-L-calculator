"use client";
import { useState } from "react";
import { Pencil } from "lucide-react";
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
type Fact = {
  key: string;
  value: string;
  raw: number | null | undefined;
  label: string;
  tone: Tone;
  note: string;
  kind: "int" | "pct" | "usd";
  save: (v: number | null) => void;
};

export function FactTiles({ api }: { api: SessionApi }) {
  const tone = (field: string): Tone => {
    if (api.drafts[field] !== undefined) return api.drafts[field] == null ? "missing" : "ae";
    const i = api.data.inputs.find((x) => x.field_key === field);
    return inputTone(i?.origin, i?.value_num);
  };
  // A company fact: a new number is saved as the AE's; clearing it brings back the company data.
  const input = (field: string) => (v: number | null) => (v == null ? api.reset(field) : api.commit(field, v));
  const growth = api.inputs.growth_12m_pct;
  const tiles: Fact[] = [
    { key: "total_employees", value: fmt.int(api.inputs.total_employees), raw: api.inputs.total_employees, label: "Total employees", tone: tone("total_employees"), note: SOURCE_TEXT[tone("total_employees")], kind: "int", save: input("total_employees") },
    { key: "locations", value: fmt.int(api.inputs.locations), raw: api.inputs.locations, label: "Locations", tone: tone("locations"), note: SOURCE_TEXT[tone("locations")], kind: "int", save: input("locations") },
    {
      key: "growth_12m_pct",
      value: growth == null ? "–" : `${fmt.one(growth)}%`,
      raw: growth,
      label: "Headcount growth, 1 year",
      tone: tone("growth_12m_pct"),
      note: SOURCE_TEXT[tone("growth_12m_pct")],
      kind: "pct",
      save: input("growth_12m_pct"),
    },
    {
      key: "price",
      value: fmt.usdShort(api.meta.price).replace("K", "k"),
      raw: api.meta.price,
      label: "TechJays price",
      tone: "assumption",
      note: "AE's quote",
      kind: "usd",
      // Clearing the price keeps the current one: a business case always has a price.
      save: (v) => v != null && api.updateMeta({ price: v }),
    },
  ];
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {tiles.map((t) => (
        <FactTile key={t.key} t={t} />
      ))}
    </div>
  );
}

/** One starting fact. Click the number to change it; Enter saves, Esc cancels. */
function FactTile({ t }: { t: Fact }) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState("");
  const done = (save: boolean) => {
    setEditing(false);
    if (!save) return;
    const s = text.replace(/[$,%\s]/g, "").trim();
    if (s === "") return t.save(null);
    // "250k" and "1.5m" work for the price.
    const m = /^(-?[\d.]+)([km])?$/i.exec(s);
    if (!m) return;
    let n = Number(m[1]);
    if (m[2]?.toLowerCase() === "k") n *= 1e3;
    if (m[2]?.toLowerCase() === "m") n *= 1e6;
    if (!Number.isFinite(n) || (t.kind !== "pct" && n < 0)) return;
    t.save(t.kind === "int" ? Math.round(n) : n);
  };
  return (
    <div
      className={cn(
        "group rounded-card border-[1.5px] px-4 py-3 transition-shadow",
        BORDER[t.tone],
        editing ? "ring-2 ring-accent" : "cursor-text hover:ring-2 hover:ring-accent/50",
      )}
      onClick={() => {
        if (editing) return;
        setText(t.raw == null ? "" : String(Math.round(t.raw * 100) / 100));
        setEditing(true);
      }}
      role={editing ? undefined : "button"}
      tabIndex={editing ? undefined : 0}
      aria-label={editing ? undefined : `${t.label}: ${t.value}. Click to change.`}
      title="Click to change"
      onKeyDown={(e) => {
        if (!editing && (e.key === "Enter" || e.key === " ")) {
          e.preventDefault();
          setText(t.raw == null ? "" : String(Math.round(t.raw * 100) / 100));
          setEditing(true);
        }
      }}
    >
      <p className="flex items-center justify-between text-[11px] font-bold uppercase tracking-[0.1em] text-ink-muted">
        {t.label}
        <Pencil className={cn("h-3.5 w-3.5 transition-opacity", editing ? "opacity-0" : "opacity-0 group-hover:opacity-60")} aria-hidden />
      </p>
      {editing ? (
        <div className="mt-1 flex items-center gap-1 font-heading text-2xl font-black text-ink">
          {t.kind === "usd" && <span>$</span>}
          <input
            autoFocus
            inputMode="decimal"
            value={text}
            aria-label={t.label}
            onChange={(e) => setText(e.target.value)}
            onFocus={(e) => e.currentTarget.select()}
            onBlur={() => done(true)}
            onKeyDown={(e) => {
              if (e.key === "Enter") done(true);
              if (e.key === "Escape") done(false);
            }}
            className="w-full min-w-0 bg-transparent outline-none tnum"
          />
          {t.kind === "pct" && <span>%</span>}
        </div>
      ) : (
        <p className="mt-1 font-heading text-2xl font-black text-ink tnum">{t.value}</p>
      )}
      <p className="mt-1 flex items-center gap-1.5 text-xs text-ink-muted">
        <Swatch tone={t.tone} />
        {editing
          ? t.kind === "usd"
            ? "Type a number such as 350000 or 350k · Enter to save"
            : t.tone === "prospect" || t.tone === "missing"
              ? "Enter to save · Esc to cancel"
              : "Enter to save · clear it to use the company data"
          : t.note.replace(/^./, (x) => x.toUpperCase())}
      </p>
    </div>
  );
}
