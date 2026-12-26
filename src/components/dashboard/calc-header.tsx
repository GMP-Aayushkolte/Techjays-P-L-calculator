"use client";
import { useState } from "react";
import { Pencil } from "lucide-react";
import { cn, fmt } from "@/lib/utils";
import type { InputTone } from "@/lib/tones";
import { Swatch } from "./legend";
import type { SessionApi } from "./use-session";

const BORDER: Record<InputTone, string> = {
  prospect: "border-accent bg-tile/60",
  ae: "border-dashed border-accent bg-card",
  assumption: "border-dashed border-orange-400 bg-orange-50/70 dark:bg-orange-950/30",
  missing: "border-dashed border-ink-muted/50 bg-card",
};

const SOURCE_TEXT: Record<InputTone, string> = {
  prospect: "Company data",
  ae: "Entered by the AE",
  assumption: "Assumption",
  missing: "Not found yet",
};

/** Page title: the company and what the page is. */
export function CalcHeader({ api }: { api: SessionApi }) {
  const c = api.data.company;
  const hq = [c.hq_city, c.hq_country].filter(Boolean).join(", ");
  return (
    <div>
      <p className="section-label">AI reimagination case</p>
      <h1 className="mt-1.5 font-heading text-3xl font-bold tracking-tight text-ink">{c.name}</h1>
      <p className="mt-1 text-sm text-ink-muted">
        {[c.industry, hq].filter(Boolean).join(" · ")}
        {(c.industry || hq) && " · "}Cost of the work today, and what AI saves
      </p>
    </div>
  );
}

/** Heading for each part of the page, with a one-line note. */
export function SectionTitle({ title, note }: { title: string; note?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 border-b border-line pb-2">
      <h2 className="font-heading text-xl font-bold text-ink">{title}</h2>
      {note && <p className="text-xs text-ink-muted">{note}</p>}
    </div>
  );
}

interface Fact {
  field: string;
  label: string;
  unit: "int" | "pct";
}

/** The facts the case starts from. */
const FACTS: Fact[] = [
  { field: "total_employees", label: "Total employees", unit: "int" },
  { field: "locations", label: "Locations", unit: "int" },
  { field: "growth_12m_pct", label: "Headcount growth, 1 year", unit: "pct" },
];

export function FactTiles({ api }: { api: SessionApi }) {
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
      {FACTS.map((f) => (
        <FactTile
          key={f.field}
          {...f}
          value={api.inputs[f.field]}
          tone={api.tone(f.field)}
          // A new number is saved as the AE's; clearing it brings back the company data.
          onSave={(v) => (v == null ? api.reset(f.field) : api.commit(f.field, v))}
        />
      ))}
    </div>
  );
}

/** "250k" and "1.5m" work too. Null when the text isn't a number. */
function parseAmount(text: string): number | null {
  const m = /^(-?[\d.]+)([km])?$/i.exec(text);
  if (!m) return null;
  const n = Number(m[1]) * ({ k: 1e3, m: 1e6 }[m[2]?.toLowerCase()] ?? 1);
  return Number.isFinite(n) ? n : null;
}

/** One starting fact. Click the number to change it; Enter saves, Esc cancels. */
function FactTile({
  label,
  unit,
  value,
  tone,
  onSave,
}: Fact & { value: number | null | undefined; tone: InputTone; onSave: (v: number | null) => void }) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState("");
  const shown = unit === "int" ? fmt.int(value) : value == null ? "–" : `${fmt.one(value)}%`;
  const start = () => {
    setText(value == null ? "" : String(Math.round(value * 100) / 100));
    setEditing(true);
  };
  const done = (save: boolean) => {
    setEditing(false);
    if (!save) return;
    const typed = text.replace(/[$,%\s]/g, "");
    if (typed === "") return onSave(null);
    const n = parseAmount(typed);
    // Growth can be negative; counts can't.
    if (n == null || (unit === "int" && n < 0)) return;
    onSave(unit === "int" ? Math.round(n) : n);
  };
  return (
    <div
      className={cn(
        "group rounded-card border-[1.5px] px-4 py-3 transition-shadow",
        BORDER[tone],
        editing ? "ring-2 ring-accent" : "cursor-text hover:ring-2 hover:ring-accent/50",
      )}
      onClick={() => {
        if (!editing) start();
      }}
      role={editing ? undefined : "button"}
      tabIndex={editing ? undefined : 0}
      aria-label={editing ? undefined : `${label}: ${shown}. Click to change.`}
      title="Click to change"
      onKeyDown={(e) => {
        if (editing || (e.key !== "Enter" && e.key !== " ")) return;
        e.preventDefault();
        start();
      }}
    >
      <p className="flex items-center justify-between font-mono text-[10.5px] font-medium uppercase tracking-[0.14em] text-ink-muted">
        {label}
        <Pencil
          className={cn("h-3.5 w-3.5 opacity-0 transition-opacity", !editing && "group-hover:opacity-60")}
          aria-hidden
        />
      </p>
      {editing ? (
        <div className="mt-1 flex items-center gap-1 font-heading text-2xl font-bold text-ink">
          <input
            autoFocus
            inputMode="decimal"
            value={text}
            aria-label={label}
            onChange={(e) => setText(e.target.value)}
            onFocus={(e) => e.currentTarget.select()}
            onBlur={() => done(true)}
            onKeyDown={(e) => {
              if (e.key === "Enter") done(true);
              if (e.key === "Escape") done(false);
            }}
            className="w-full min-w-0 bg-transparent outline-none tnum"
          />
          {unit === "pct" && <span>%</span>}
        </div>
      ) : (
        <p className="mt-1 font-heading text-2xl font-bold text-ink tnum">{shown}</p>
      )}
      <p className="mt-1 flex items-center gap-1.5 text-xs text-ink-muted">
        <Swatch tone={tone} />
        {!editing
          ? SOURCE_TEXT[tone]
          : tone === "prospect" || tone === "missing"
            ? "Enter to save · Esc to cancel"
            : "Enter to save · clear it to use the company data"}
      </p>
    </div>
  );
}
