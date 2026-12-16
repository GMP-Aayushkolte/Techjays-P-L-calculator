"use client";
import { createContext, useContext, useState, type ReactNode } from "react";
import { AlertTriangle, ArrowRight, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn, fmt } from "@/lib/utils";
import { CountUp, Flash, Pulse } from "@/components/motion/motion";
import { Bar } from "@/components/motion/reveal";
import { DEFAULT_SETTINGS, SETTING_KIND, USE_CASES, type CalcResult, type OutputRow, type SettingKey } from "@/lib/calculator";

export const SETTING_LABEL: Record<string, string> = {
  cost_per_hour: "Cost per hour worked (wages + benefits)",
  work_hours_year: "Work hours a year",
  safety_cut: "Safety cut on every AI time cut",
  months_to_live: "Months to go live",
  cut_estimating: "AI time cut: estimating",
  cut_win_rate: "Win-rate lift",
  cut_reporting: "AI time cut: reporting",
  cut_documents: "AI time cut: documents",
  cut_default: "AI time cut: other tasks",
  bookings_per_rep: "Sales per sales person a year",
  bid_share: "Share of sales won by bidding",
  gross_margin: "Profit margin on new revenue",
  share_estimating: "Estimators' time spent quoting",
  share_proposals: "Admin time on documents",
  share_coordination: "Admin time on project coordination",
  share_invoicing: "Finance time on invoicing and AP / AR",
  share_reporting: "Finance time on reporting",
  share_service_inbox: "Customer service time in the inbox",
  share_hr_admin: "HR time on onboarding and admin",
  share_dispatch: "Operations time on dispatch and scheduling",
  share_site_rollup: "Operations time on site reports",
  share_engineering_docs: "Engineering time on documents and specs",
  share_it_helpdesk: "IT time on helpdesk tickets",
  share_marketing_content: "Marketing time writing content",
  share_contract_review: "Legal time reviewing contracts and compliance",
  share_exec_reporting: "Management time on reports and briefings",
  scenario_low: "Low scenario multiplier",
  scenario_high: "High scenario multiplier",
  cap_dept_share: "Cap: most of one department AI can free",
  cap_upside_ratio: "Cap: profit on new revenue, × cost savings",
  roi_flag: "Flag a year-1 ROI above",
  productive_hours: "Productive hours a year (no longer used)",
  cost_per_hire: "Cost per hire (no longer used)",
  running_cost_pct: "Running cost a year (licence, support, hosting), % of price",
  internal_hours: "Prospect's team time to set it up",
  price_base: "Suggested price: base, for a small company",
  price_base_employees: "Suggested price: company size the base covers",
  price_size_exponent: "Suggested price: growth with headcount (0.5 = square root)",
  discount_rate: "Discount rate (no longer used)",
};

export function formatSetting(key: string, value: number, unit?: string | null) {
  if (key === "cost_per_hour") return `$${value.toFixed(2)}`;
  if (unit === "USD" || key === "cost_per_hire" || key === "bookings_per_rep") return fmt.usd(value);
  if (unit === "h/yr" || key === "productive_hours" || key === "work_hours_year" || key === "internal_hours") return `${fmt.int(value)} h`;
  if (key === "months_to_live") return `${value} months`;
  if (key === "roi_flag") return `${value}×`;
  if (key === "price_base") return fmt.usd(value);
  if (key === "price_base_employees") return `${fmt.int(value)} employees`;
  if (key === "price_size_exponent") return `^ ${value}`;
  if (key === "cap_upside_ratio") return `${value}× cost savings`;
  if (key === "safety_cut" || key.startsWith("scenario_")) return `× ${value}`;
  return fmt.pct(value * 100, (value * 100) % 1 === 0 ? 0 : 1);
}

// ---------- Colour by source --------------------------------------------------

import { inputTone, staffSummary, type Tone } from "./tones";
export { inputTone, staffSummary, type Tone };

const TONE: Record<Tone, string> = {
  prospect: "border-accent bg-tile text-accent-ink",
  ae: "border-dashed border-accent bg-card text-accent-ink",
  public: "border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-100",
  techjays: "border-violet-200 bg-violet-50 text-violet-900 dark:border-violet-800 dark:bg-violet-950/40 dark:text-violet-100",
  assumption: "border-dashed border-orange-400 bg-orange-50 text-orange-900 dark:bg-orange-950/40 dark:text-orange-100",
  result: "border-tj-navy bg-tj-navy text-white dark:border-white dark:bg-white dark:text-black",
  final: "border-accent bg-accent text-on-accent",
  missing: "border-dashed border-ink-muted/50 bg-card text-ink-muted",
};

export const LEGEND: { tone: Tone; label: string }[] = [
  { tone: "prospect", label: "Prospect fact (company data)" },
  { tone: "ae", label: "Entered by the AE" },
  { tone: "public", label: "Public fact (US government, BLS)" },
  { tone: "techjays", label: "TechJays fact (published or internal)" },
  { tone: "assumption", label: "Assumption, to replace" },
  { tone: "result", label: "Result" },
];

export const settingTone = (key: SettingKey): Tone => SETTING_KIND[key];


export function Swatch({ tone }: { tone: Tone }) {
  return <span className={cn("inline-block h-3 w-3 shrink-0 rounded-[3px] border", TONE[tone])} aria-hidden />;
}

export function Legend() {
  return (
    <div className="flex flex-wrap gap-x-5 gap-y-1.5 text-xs text-ink">
      {LEGEND.map((l) => (
        <span key={l.tone} className="inline-flex items-center gap-1.5">
          <Swatch tone={l.tone} /> {l.label}
        </span>
      ))}
    </div>
  );
}

/** How a chip can be changed: the number it holds and where a new one goes. */
interface ChipEdit {
  value: number | null;
  kind: "pct" | "num" | "usd";
  onSave: (v: number | null) => void;
}

/** Lets the dashboard make chips editable; the share page leaves it empty (read-only). */
export interface Editor {
  setSetting: (key: SettingKey, v: number | null) => void;
  setInput: (field: string, v: number | null) => void;
  setPrice: (v: number) => void;
  overridden: Set<string>;
}
export const EditContext = createContext<Editor | null>(null);

const toText = (e: ChipEdit) => (e.value == null ? "" : e.kind === "pct" ? String(Math.round(e.value * 100 * 100) / 100) : String(Math.round(e.value * 100) / 100));

function Chip({
  v,
  label,
  tone,
  edit,
  className,
  compact,
  cell,
}: {
  v: ReactNode;
  label: string;
  tone: Tone;
  edit?: ChipEdit;
  className?: string;
  /** No caption under the number: the table column already names it. */
  compact?: boolean;
  /** A right-aligned number cell for the statement layout (no caption, fixed width). */
  cell?: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState("");
  const box = cn(
    "inline-flex min-w-[56px] flex-col items-center justify-center rounded-md border px-2.5 text-center",
    compact || cell ? "h-8" : "py-1",
    TONE[tone],
    cell && "w-[96px] items-end text-right",
    className,
  );
  const caption = compact || cell ? null : <span className="text-[9.5px] leading-tight opacity-80">{label}</span>;

  if (!edit) {
    return (
      <span className={box}>
        <span className="font-heading text-sm font-extrabold leading-tight tnum">{v}</span>
        {caption}
      </span>
    );
  }
  if (editing) {
    const done = (save: boolean) => {
      setEditing(false);
      if (!save) return;
      const t = text.replace(/[$,%\s]/g, "");
      if (t === "") return edit.onSave(null);
      const n = Number(t);
      if (!Number.isFinite(n) || n < 0) return;
      edit.onSave(edit.kind === "pct" ? n / 100 : n);
    };
    return (
      <span className={cn(box, "ring-2 ring-accent")}>
        <span className="flex items-center gap-0.5 font-heading text-sm font-extrabold leading-tight">
          {edit.kind === "usd" && "$"}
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
            className="w-16 bg-transparent text-center outline-none tnum"
          />
          {edit.kind === "pct" && "%"}
        </span>
        {caption}
      </span>
    );
  }
  return (
    <button
      type="button"
      title="Click to change. Clear it to go back to the default."
      aria-label={`${label}: click to change`}
      onClick={() => {
        setText(toText(edit));
        setEditing(true);
      }}
      className={cn(box, "cursor-text transition-shadow hover:ring-2 hover:ring-accent/60")}
    >
      <span className="font-heading text-sm font-extrabold leading-tight tnum">{v}</span>
      {caption}
    </button>
  );
}

/** Edit helpers for a step: undefined on read-only pages. */
function useEdits() {
  const ed = useContext(EditContext);
  return {
    /** A setting chip: shows `shown`, stores `shown ÷ scale` (e.g. a scenario-scaled AI %). */
    setting: (key: SettingKey, shown: number, kind: ChipEdit["kind"], scale = 1): ChipEdit | undefined =>
      ed ? { value: shown, kind, onSave: (v) => ed.setSetting(key, v == null ? null : v / scale) } : undefined,
    input: (field: string, value: number | null, kind: ChipEdit["kind"] = "num"): ChipEdit | undefined =>
      ed ? { value, kind, onSave: (v) => ed.setInput(field, v) } : undefined,
    price: (value: number): ChipEdit | undefined => (ed ? { value, kind: "usd", onSave: (v) => ed.setPrice(v ?? 0) } : undefined),
    /** Tone of a setting: dashed once the AE changed it for this calculator. */
    tone: (key: SettingKey, base?: Tone): Tone => (ed?.overridden.has(key) ? "ae" : base ?? settingTone(key)),
    ed,
  };
}

function Op({ children }: { children: ReactNode }) {
  return <span className="w-3 text-center text-sm font-semibold text-ink-muted">{children}</span>;
}

function Chain({ children }: { children: ReactNode }) {
  return <div className="flex flex-wrap items-center gap-x-1.5 gap-y-2">{children}</div>;
}

function Step({
  n,
  title,
  proof,
  sub,
  children,
  className,
}: {
  n?: number | string;
  title: string;
  proof?: string;
  sub?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("rounded-card border border-line bg-card p-5 transition-shadow duration-300 hover:shadow-card", className)}>
      <header className="flex flex-wrap items-center gap-x-3 gap-y-1">
        {n != null && (
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-tj-navy text-xs font-black text-white dark:bg-white dark:text-black">
            {n}
          </span>
        )}
        <div className="min-w-0">
          <h3 className="font-heading text-[17px] font-extrabold leading-tight text-ink">{title}</h3>
          {sub && <p className="mt-0.5 text-xs text-ink-muted">{sub}</p>}
        </div>
        {proof && <span className="ml-auto text-[11px] text-ink-muted">Proof: {proof}</span>}
      </header>
      <div className="mt-4 space-y-2.5">{children}</div>
    </section>
  );
}

// ---------- Numbers ------------------------------------------------------------

const k = (v: number) => fmt.usdShort(v).replace("K", "k");
const pct = (v: number) => {
  const p = v * 100;
  return `${Math.abs(p % 1) < 0.05 ? p.toFixed(0) : p.toFixed(1)}%`;
};
const hours = (v: number) => `${fmt.int(v)} h`;
/** 12.3× under 100, 2,676× above: decimals stop meaning anything at that size. */
const times = (v: number | null | undefined) => (v == null || !Number.isFinite(v) ? "–" : v >= 100 ? `${fmt.int(v)}×` : `${fmt.one(v)}×`);

// ---------- Step labels -------------------------------------------------------

const DEPT_NOUN: Record<string, string> = {
  dept_estimating: "estimators",
  dept_admin: "admin staff",
  dept_sales: "sales people",
  dept_finance: "finance staff",
  dept_customer_service: "service staff",
  dept_hr: "HR staff",
  dept_operations: "operations staff",
  dept_engineering: "engineers",
  dept_it: "IT staff",
  dept_marketing: "marketing staff",
  dept_legal: "legal staff",
  dept_management: "managers",
};

const SHARE_NOUN: Record<string, string> = {
  B1: "time spent quoting",
  B3: "time on documents",
  B4: "time coordinating",
  B5: "time on invoicing",
  B6: "time on reports",
  B7: "time in the inbox",
  B8: "time on HR admin",
  B9: "time dispatching",
  B10: "time on site reports",
  B11: "time on documents and specs",
  B12: "time on helpdesk tickets",
  B13: "time writing content",
  B14: "time reviewing contracts",
  B15: "time on reports and briefings",
};

const STEP_TITLE: Record<string, string> = {
  B1: "Estimating hours saved",
  B2: "New revenue from a higher win rate",
  B3: "Document work saved",
  B4: "Project coordination hours saved",
  B5: "Invoicing and AP / AR hours saved",
  B6: "Management reporting hours saved",
  B7: "Customer service hours saved",
  B8: "HR onboarding and admin hours saved",
  B9: "Dispatch and scheduling hours saved",
  B10: "Multi-site roll-up hours saved",
  B11: "Engineering documents hours saved",
  B12: "IT helpdesk hours saved",
  B13: "Marketing content hours saved",
  B14: "Contract and compliance review hours saved",
  B15: "Executive reporting hours saved",
};

const PROOF: Record<string, string> = {
  B1: "Vortex, Specialty Pipes & Tubes, Cowboy Logistics",
  B2: "ACCO bidding platform",
  B3: "ACCO submittals, TechJays deck system",
};

const CUT_OF: Record<string, SettingKey> = {
  B1: "cut_estimating",
  B2: "cut_win_rate",
  B3: "cut_documents",
  B4: "cut_default",
  B5: "cut_default",
  B6: "cut_reporting",
  B7: "cut_default",
  B8: "cut_default",
  B9: "cut_default",
  B10: "cut_reporting",
  B11: "cut_default",
  B12: "cut_default",
  B13: "cut_documents",
  B14: "cut_default",
  B15: "cut_reporting",
};

const SHARE_OF: Record<string, SettingKey> = {
  B1: "share_estimating",
  B3: "share_proposals",
  B4: "share_coordination",
  B5: "share_invoicing",
  B6: "share_reporting",
  B7: "share_service_inbox",
  B8: "share_hr_admin",
  B9: "share_dispatch",
  B10: "share_site_rollup",
  B11: "share_engineering_docs",
  B12: "share_it_helpdesk",
  B13: "share_marketing_content",
  B14: "share_contract_review",
  B15: "share_exec_reporting",
};

/** Step numbers: every hours area is in step 1 (the table), the revenue area is step 2. */
export function stepNumbers(r: CalcResult): Record<string, number> {
  const out: Record<string, number> = {};
  r.rows.filter((x) => x.inPitch).forEach((x) => (out[x.id] = x.kind === "hours" ? 1 : 2));
  return out;
}

export const areaName = (id: string) => USE_CASES.find((u) => u.id === id)?.name ?? id;

export const stepTitle = (id: string) => STEP_TITLE[id] ?? id;

// ---------- Steps -------------------------------------------------------------

/** Colour of each department count, keyed by department field. */
export type StaffTone = Record<string, Tone>;

/** Step 2: profit from a higher win rate, laid out as a statement. */
function RevenueStep({ row, r, n, staffTone, scenario, className }: { row: OutputRow; r: CalcResult; n: number; staffTone: StaffTone; scenario: string; className?: string }) {
  const e = useEdits();
  const title = `Profit from winning more bids (${row.id})`;
  const scale = r.scenarioFactor || 1;
  const aiTone: Tone = scenario === "base" ? e.tone("cut_win_rate") : e.tone("cut_win_rate", "assumption");
  const capped = row.capFactor < 1;
  const ai = (
    <Chip v={pct(row.ai)} label="better win rate" tone={aiTone} edit={e.setting("cut_win_rate", row.ai, "pct", scale)} cell />
  );
  const safety = <Chip v={row.safety} label="safety cut" tone={e.tone("safety_cut", "assumption")} edit={e.setting("safety_cut", row.safety, "num")} cell />;

  if (row.basis === "missing") {
    return (
      <Step n={n} title={title} proof={PROOF[row.id]} className={className}>
        <Ledger>
          <Line
            label={`${DEPT_NOUN[row.dept] ?? "Staff"}`.replace(/^./, (x) => x.toUpperCase())}
            note={row.staffKnown ? "None found in the company data: click the box if they have some." : "No count yet: click the box to enter it."}
          >
            <Chip v="–" label={DEPT_NOUN[row.dept] ?? "staff"} tone="missing" edit={e.input(row.dept, null)} cell />
          </Line>
        </Ledger>
      </Step>
    );
  }

  return (
    <Step n={n} title={title} sub="More bids won with faster, sharper estimates" proof={PROOF[row.id]} className={className}>
      <Ledger>
        {row.basis === "discovery" ? (
          row.winTarget != null ? (
            <>
              <Line label="Target win rate" note="from the call">
                <Chip v={`${fmt.one(row.winTarget)}%`} label="target win rate" tone="ae" edit={e.input("target_win_rate_pct", row.winTarget)} cell />
              </Line>
              <Line op="−" label="Current win rate">
                <Chip v={`${fmt.one(row.winNow)}%`} label="current win rate" tone="ae" edit={e.input("win_rate_pct", row.winNow)} cell />
              </Line>
              <Line op="×" label="Bids a year">
                <Chip v={fmt.int(row.estimates)} label="bids a year" tone="ae" edit={e.input("estimates_per_year", row.estimates)} cell />
              </Line>
              <Line op="×" label="Average job value">
                <Chip v={k(row.jobValue ?? 0)} label="average job value" tone="ae" edit={e.input("avg_job_value", row.jobValue, "usd")} cell />
              </Line>
            </>
          ) : (
            <>
              <Line label="Bids a year" note="from the call">
                <Chip v={fmt.int(row.estimates)} label="bids a year" tone="ae" edit={e.input("estimates_per_year", row.estimates)} cell />
              </Line>
              <Line op="×" label="Average job value">
                <Chip v={k(row.jobValue ?? 0)} label="average job value" tone="ae" edit={e.input("avg_job_value", row.jobValue, "usd")} cell />
              </Line>
              <Line op="×" label="Current win rate">
                <Chip v={`${fmt.one(row.winNow)}%`} label="current win rate" tone="ae" edit={e.input("win_rate_pct", row.winNow)} cell />
              </Line>
              <Line op="×" label="Better win rate with AI">{ai}</Line>
              <Line op="×" label="Safety cut" note="we count only part of the result">{safety}</Line>
            </>
          )
        ) : (
          <>
            <Line label="Sales people">
              <Chip v={row.staff ? fmt.int(row.staff) : "–"} label="sales people" tone={staffTone[row.dept] ?? "missing"} edit={e.input(row.dept, row.staff || null)} cell />
            </Line>
            <Line op="×" label="Sales per person a year">
              <Chip v={k(row.perPerson)} label="sales per person a year" tone={e.tone("bookings_per_rep")} edit={e.setting("bookings_per_rep", row.perPerson, "usd")} cell />
            </Line>
            <Line op="×" label="Share of sales won through bids">
              <Chip v={pct(row.bidShare)} label="share won by bidding" tone={e.tone("bid_share")} edit={e.setting("bid_share", row.bidShare, "pct")} cell />
            </Line>
            <Line op="×" label="Better win rate with AI">{ai}</Line>
            <Line op="×" label="Safety cut" note="we count only part of the result">{safety}</Line>
          </>
        )}
        <Line op="=" label="New revenue a year" kind="sub">
          <Num v={k(row.newRevenue)} kind="sub" />
        </Line>
        <Line op="×" label="Profit margin">
          <Chip v={pct(row.margin)} label="profit margin" tone={e.tone("gross_margin")} edit={e.setting("gross_margin", row.margin, "pct")} cell />
        </Line>
        {capped ? (
          <>
            <Line op="=" label="Profit a year, before the cap" kind="sub">
              <Num v={k(row.profitPerYear)} kind="sub" />
            </Line>
            <Line op="×" label="Credibility cap" note="new-revenue profit counts at most as much as the cost savings">
              <Num v={`${Math.round(row.capFactor * 100)}%`} />
            </Line>
            <Line op="=" label="Profit a year, counted" kind="total">
              <Num v={k(row.counted)} kind="total" />
            </Line>
          </>
        ) : (
          <Line op="=" label="Profit a year" kind="total">
            <Num v={k(row.profitPerYear)} kind="total" />
          </Line>
        )}
      </Ledger>
    </Step>
  );
}

// ---------- Statement layout -------------------------------------------------------

/** A calculation read top to bottom, like a P&L: operator, label, then the number in one right-hand column. */
function Ledger({ children }: { children: ReactNode }) {
  return <div className="flex flex-col">{children}</div>;
}

function Line({
  op,
  label,
  note,
  kind = "value",
  children,
}: {
  op?: string;
  label: ReactNode;
  note?: ReactNode;
  kind?: "value" | "sub" | "total";
  children: ReactNode;
}) {
  return (
    <div
      className={cn(
        "grid min-h-[42px] grid-cols-[18px_minmax(0,1fr)_auto] items-center gap-x-3 py-1",
        kind === "sub" && "mt-1 border-t border-line pt-2",
        kind === "total" && "mt-2 rounded-lg bg-tile px-3 py-2.5 -mx-3",
      )}
    >
      <span className={cn("text-center text-sm font-semibold", kind === "total" ? "text-accent-ink" : "text-ink-muted")}>{op}</span>
      <div className="min-w-0">
        <p
          className={cn(
            "leading-tight",
            kind === "total" ? "font-heading text-[15px] font-extrabold text-ink" : kind === "sub" ? "text-[13.5px] font-semibold text-ink" : "text-[13.5px] text-ink",
          )}
        >
          {label}
        </p>
        {note && <p className="mt-0.5 text-[11px] leading-tight text-ink-muted">{note}</p>}
      </div>
      <div className="flex justify-end">{children}</div>
    </div>
  );
}

/** A worked-out number in the right-hand column (not editable). */
function Num({ v, kind = "value" }: { v: ReactNode; kind?: "value" | "sub" | "total" }) {
  return (
    <span
      className={cn(
        // pr-2.5 lines every figure up with the text inside the editable boxes above and below it.
        "block min-w-[96px] pr-2.5 text-right tnum",
        kind === "total"
          ? "font-heading text-xl font-black text-accent-ink"
          : kind === "sub"
            ? "font-heading text-[15px] font-extrabold text-ink"
            : "text-sm font-semibold text-ink",
      )}
    >
      <Flash value={String(v)} className="px-1 -mx-1">{v}</Flash>
    </span>
  );
}

/** Step 1: every hours-saving area in one aligned table, still editable number by number. */
function HoursTable({ r, n, staffTone, scenario }: { r: CalcResult; n: number; staffTone: StaffTone; scenario: string }) {
  const e = useEdits();
  const rows = r.rows.filter((x) => x.inPitch && x.kind === "hours");
  const scale = r.scenarioFactor || 1;
  const live = rows.filter((x) => x.basis !== "missing");
  const totalHours = live.reduce((a, x) => a + x.hoursSaved * x.capFactor, 0);
  const totalPeople = live.reduce((a, x) => a + x.people * x.capFactor, 0);
  const maxCounted = Math.max(1, ...live.map((x) => x.counted));
  const cell = "w-[84px]";
  return (
    <Step n={n} title="Hours saved by AI, area by area" sub="Each row: staff × work hours × time on the task × AI time cut × safety cut. Click any coloured number to change it.">
      <div className="flex flex-wrap items-center gap-x-1.5 gap-y-2 rounded-lg border border-line bg-bg px-3 py-2.5 text-xs text-ink-muted">
        <span className="mr-1 font-semibold text-ink">Same for every row</span>
        <Chip v={`${fmt.int(r.hoursYear)} h`} label="work hours a year" tone={e.tone("work_hours_year")} edit={e.setting("work_hours_year", r.hoursYear, "num")} />
        <Chip v={r.safety} label="safety cut" tone={e.tone("safety_cut", "assumption")} edit={e.setting("safety_cut", r.safety, "num")} />
        <Chip
          v={fmt.usd(r.costPerEmployee)}
          label="cost per employee"
          tone={e.tone("cost_per_hour")}
          edit={e.setting("cost_per_hour", r.costPerEmployee, "usd", r.hoursYear || 1)}
        />
        <span className="ml-1">People = hours saved ÷ {fmt.int(r.hoursYear)} · Saved a year = people × {fmt.usd(r.costPerEmployee)}</span>
      </div>
      <div className="-mx-5 overflow-x-auto">
        <table className="w-full min-w-[860px] text-sm">
          <thead>
            <tr className="border-b border-line text-left text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-muted">
              <th className="py-2 pl-5 pr-3">Area</th>
              <th className="px-2 py-2 text-center">Staff in team</th>
              <th className="px-2 py-2 text-center">Time on task</th>
              <th className="px-2 py-2 text-center">AI time cut</th>
              <th className="px-3 py-2 text-right">Hours saved</th>
              <th className="px-3 py-2 text-right">People</th>
              <th className="py-2 pl-3 pr-5 text-right">Saved a year</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const cut = CUT_OF[row.id];
              const share = SHARE_OF[row.id];
              const aiTone: Tone = scenario === "base" ? e.tone(cut) : e.tone(cut, "assumption");
              const staff = (
                <Chip
                  v={row.staff ? fmt.int(row.staff) : "–"}
                  label={DEPT_NOUN[row.dept]}
                  tone={staffTone[row.dept] ?? "missing"}
                  edit={e.input(row.dept, row.staff || null)}
                  className={cell}
                  compact
                />
              );
              return (
                <tr key={row.id} className="border-b border-line align-middle transition-colors last:border-0 hover:bg-bg/60">
                  <td className="py-2.5 pl-5 pr-3">
                    <div className="flex items-center gap-2.5">
                      <span className="w-9 shrink-0 rounded bg-tile text-center px-1.5 py-0.5 text-[10px] font-bold text-ink-muted">{row.id}</span>
                      <div>
                        <p className="font-semibold leading-tight text-ink">{areaName(row.id)}</p>
                        <p className="mt-0.5 text-[11px] leading-tight text-ink-muted">
                          {DEPT_NOUN[row.dept]?.replace(/^./, (c) => c.toUpperCase())}
                          {row.basis === "discovery" ? " · estimates × minutes from the call" : ` · ${SHARE_NOUN[row.id]}`}
                        </p>
                        {PROOF[row.id] && <p className="text-[11px] leading-tight text-ink-muted">Proof: {PROOF[row.id]}</p>}
                      </div>
                    </div>
                  </td>
                  {row.basis === "missing" ? (
                    <>
                      <td className="px-2 py-2.5 text-center">{staff}</td>
                      <td colSpan={5} className="py-2.5 pl-2 pr-5 text-xs text-ink-muted">
                        {row.staffKnown
                          ? `No ${DEPT_NOUN[row.dept] ?? "staff"} found in the company data (0): enter a number if they have some.`
                          : `No ${DEPT_NOUN[row.dept] ?? "staff"} count yet: enter it to include this area.`}
                      </td>
                    </>
                  ) : (
                    <>
                      <td className="px-2 py-2.5 text-center">
                        {row.basis === "discovery" ? (
                          <Chip v={fmt.int(row.estimates)} label="estimates a year" tone="ae" edit={e.input("estimates_per_year", row.estimates)} className={cell} compact />
                        ) : (
                          staff
                        )}
                      </td>
                      <td className="px-2 py-2.5 text-center">
                        {row.basis === "discovery" ? (
                          <Chip v={`${fmt.int(row.minutes)} min`} label="per estimate" tone="ae" edit={e.input("minutes_per_estimate", row.minutes)} className={cell} compact />
                        ) : (
                          <Chip v={pct(row.share)} label={SHARE_NOUN[row.id]} tone={e.tone(share)} edit={e.setting(share, row.share, "pct")} className={cell} compact />
                        )}
                      </td>
                      <td className="px-2 py-2.5 text-center">
                        <Chip v={pct(row.ai)} label="time cut by AI" tone={aiTone} edit={e.setting(cut, row.ai, "pct", scale)} className={cell} compact />
                      </td>
                      <td className="px-3 py-2.5 text-right tnum text-ink"><Flash value={hours(row.hoursSaved)} className="px-1 -mx-1">{hours(row.hoursSaved)}</Flash></td>
                      <td className="px-3 py-2.5 text-right tnum text-ink"><Flash value={fmt.one(row.people)} className="px-1 -mx-1">{fmt.one(row.people)}</Flash></td>
                      <td className="py-2.5 pl-3 pr-5 text-right">
                        <p className="font-heading text-base font-extrabold tnum text-ink"><Flash value={k(row.counted)} className="px-1 -mx-1">{k(row.counted)}</Flash></p>
                        {/* Share of the biggest area: glides to its new length after every edit. */}
                        <Bar value={row.counted / maxCounted} trackClassName="ml-auto mt-1 h-1 w-24" />
                        {row.capFactor < 1 && (
                          <p className="text-[11px] text-orange-600">capped from {k(row.savedPerYear)}</p>
                        )}
                      </td>
                    </>
                  )}
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr className="border-t-2 border-ink/80 bg-bg/60">
              <td className="py-3 pl-5 pr-3 font-heading font-extrabold text-ink" colSpan={4}>
                Cost savings a year
              </td>
              <td className="px-3 py-3 text-right font-semibold tnum text-ink">{hours(totalHours)}</td>
              <td className="px-3 py-3 text-right font-semibold tnum text-ink">{fmt.one(totalPeople)}</td>
              <td className="py-3 pl-3 pr-5 text-right font-heading text-lg font-black tnum text-accent-ink"><Pulse value={r.costSavings}><CountUp value={r.costSavings} format={(v) => (v == null ? "–" : k(v))} /></Pulse></td>
            </tr>
          </tfoot>
        </table>
      </div>
    </Step>
  );
}

/** Hours a year a team spends on the task today, before AI: staff × time share, or the AE's estimates × minutes. */
const hoursOnTask = (row: OutputRow, hoursYear: number) =>
  row.basis === "discovery" ? ((row.estimates ?? 0) * (row.minutes ?? 0)) / 60 : row.staff * row.share * hoursYear;

/**
 * The overview: each project with the team, the share of its time on the task, and what that time costs today.
 * AI cuts, hours saved and people are in the Calculation view.
 */
export function ReturnOverview({ r, staffTone, onOpen }: { r: CalcResult; staffTone: StaffTone; onOpen: () => void }) {
  const e = useEdits();
  const rows = r.rows.filter((x) => x.inPitch && x.kind === "hours");
  const costOf = (row: OutputRow) => (row.basis === "missing" ? 0 : hoursOnTask(row, r.hoursYear) * r.costPerHour);
  const total = rows.reduce((a, x) => a + costOf(x), 0);
  const max = Math.max(1, ...rows.map(costOf));
  const counted = rows.filter((x) => x.basis !== "missing").length;
  const grid = "grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-x-3 gap-y-2 sm:grid-cols-[minmax(0,1fr)_104px_104px_minmax(120px,168px)] sm:gap-x-4";
  return (
    <section className="overflow-hidden rounded-card border border-line bg-card">
      <div className={cn(grid, "hidden border-b border-line px-5 py-2.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-muted sm:grid")}>
        <span>Project</span>
        <span className="text-center">Staff in team</span>
        <span className="text-center">Time on task</span>
        <span className="text-right">Cost this represents</span>
      </div>
      <ul className="divide-y divide-line">
        {rows.map((row) => {
          const share = SHARE_OF[row.id];
          const missing = row.basis === "missing";
          const cost = costOf(row);
          const staff = (
            <Chip
              v={row.staff ? fmt.int(row.staff) : "–"}
              label={DEPT_NOUN[row.dept]}
              tone={staffTone[row.dept] ?? "missing"}
              edit={e.input(row.dept, row.staff || null)}
              className="w-[88px]"
              compact
            />
          );
          return (
            <li key={row.id} className={cn(grid, "px-5 py-3 transition-colors hover:bg-bg/60")}>
              <div className="col-span-3 flex min-w-0 items-center gap-3 sm:col-span-1">
                <span className="w-9 shrink-0 rounded bg-tile px-1.5 py-0.5 text-center text-[10px] font-bold text-ink-muted">{row.id}</span>
                <div className="min-w-0">
                  <p className="truncate font-semibold leading-tight text-ink">{areaName(row.id)}</p>
                  <p className="mt-0.5 truncate text-[11px] leading-tight text-ink-muted">
                    {missing
                      ? row.staffKnown
                        ? `No ${DEPT_NOUN[row.dept] ?? "staff"} found: enter a number to include it`
                        : `No ${DEPT_NOUN[row.dept] ?? "staff"} count yet: enter one to include it`
                      : `${DEPT_NOUN[row.dept]?.replace(/^./, (c) => c.toUpperCase())} · ${row.basis === "discovery" ? "estimates × minutes from the call" : SHARE_NOUN[row.id]}`}
                  </p>
                </div>
              </div>
              <div className="flex justify-start sm:justify-center">
                {row.basis === "discovery" ? (
                  <Chip v={fmt.int(row.estimates)} label="estimates a year" tone="ae" edit={e.input("estimates_per_year", row.estimates)} className="w-[88px]" compact />
                ) : (
                  staff
                )}
              </div>
              <div className="flex justify-start sm:justify-center">
                {missing ? (
                  <span className="text-ink-muted">–</span>
                ) : row.basis === "discovery" ? (
                  <Chip v={`${fmt.int(row.minutes)} min`} label="per estimate" tone="ae" edit={e.input("minutes_per_estimate", row.minutes)} className="w-[88px]" compact />
                ) : (
                  <Chip v={pct(row.share)} label={SHARE_NOUN[row.id]} tone={e.tone(share)} edit={e.setting(share, row.share, "pct")} className="w-[88px]" compact />
                )}
              </div>
              <div className="text-right">
                {missing ? (
                  <span className="text-ink-muted">–</span>
                ) : (
                  <>
                    <p className="font-heading text-base font-extrabold tnum text-ink">
                      <Flash value={k(cost)} className="-mx-1 px-1">{k(cost)}</Flash>
                      <span className="ml-1 text-[11px] font-semibold text-ink-muted">/ yr</span>
                    </p>
                    <Bar value={cost / max} trackClassName="ml-auto mt-1 h-1 w-full max-w-[140px]" />
                  </>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3 border-t-2 border-ink/80 bg-bg/60 px-5 py-4">
        <div className="min-w-0">
          <p className="font-heading font-extrabold text-ink">Staff time on these tasks today</p>
          <p className="text-xs text-ink-muted">
            {counted} of {rows.length} areas with staff · hours on the task × ${r.costPerHour.toFixed(2)} an hour
          </p>
        </div>
        <p className="ml-auto font-heading text-2xl font-black tnum text-accent-ink">
          <Pulse value={total}><CountUp value={total} format={(v) => (v == null ? "–" : k(v))} /></Pulse>
          <span className="ml-1 text-xs font-semibold text-ink-muted">a year</span>
        </p>
        <Button onClick={onOpen} className="group w-full sm:w-auto">
          Calculation
          <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
        </Button>
      </div>
    </section>
  );
}

/** Every calculation step, in reading order. Used by the calculator and the CXO appendix. */
export function CalcSteps({
  r,
  staffTone,
  scenario,
  hoursOnly,
}: {
  r: CalcResult;
  staffTone: StaffTone;
  scenario: string;
  /** Only step 1 (the hours table): the dashboard leaves out steps 2–6; the CXO appendix shows them all. */
  hoursOnly?: boolean;
}) {
  const rev = r.rows.filter((x) => x.inPitch && x.kind === "revenue");
  const hasHours = r.rows.some((x) => x.inPitch && x.kind === "hours");
  let n = 0;
  const next = () => ++n;
  // Cards sit two by two; the three-year table takes the full width when it would be alone on its row.
  const threeWide = (rev.length + 3) % 2 === 0;
  return (
    <div className="space-y-4">
      {hasHours && <HoursTable r={r} n={next()} staffTone={staffTone} scenario={scenario} />}
      {!hoursOnly && (
        <div className="grid gap-4 lg:grid-cols-2">
        {rev.map((row) => (
          <RevenueStep key={row.id} row={row} r={r} n={next()} staffTone={staffTone} scenario={scenario} />
        ))}
        <CostStep r={r} n={next()} />
        <PnlStep r={r} n={next()} />
        <RoiStep r={r} n={next()} />
        <ThreeYearStep r={r} n={next()} className={threeWide ? "lg:col-span-2" : undefined} />
        </div>
      )}
    </div>
  );
}

/** "Months live in year 1" is stored as months to go live (12 − months live). */
const monthsLiveEdit = (e: ReturnType<typeof useEdits>, live: number): ChipEdit | undefined =>
  e.ed ? { value: live, kind: "num", onSave: (v) => e.ed!.setSetting("months_to_live", v == null ? null : Math.max(0, 12 - v)) } : undefined;

/** The full cost a CFO counts: price, the prospect's own team time, and the running cost once live. */
export function CostStep({ r, n }: { r: CalcResult; n: number }) {
  const e = useEdits();
  const pctRun = r.price > 0 ? r.runningCostYear / r.price : 0;
  const live = 12 - r.monthsToLive;
  const teamCost = r.oneTimeCost - r.price;
  const runYear1 = r.year1Cost - r.oneTimeCost;
  return (
    <Step n={n} title="The full cost" sub="The build, the prospect's own team time, and running costs once live">
      <Ledger>
        <Line label="Prospect team time" note="their people's hours on the project">
          <Chip v={`${fmt.int(r.internalHours)} h`} label="prospect team time" tone={e.tone("internal_hours")} edit={e.setting("internal_hours", r.internalHours, "num")} cell />
        </Line>
        <Line op="×" label="Cost per hour" note="salary plus benefits">
          <Chip v={`$${r.costPerHour.toFixed(2)}`} label="cost per hour" tone={e.tone("cost_per_hour")} edit={e.setting("cost_per_hour", r.costPerHour, "usd")} cell />
        </Line>
        <Line op="+" label="TechJays price" note={<PriceHint r={r} />}>
          <Chip v={k(r.price)} label="TechJays price" tone="assumption" edit={e.price(r.price)} cell />
        </Line>
        <Line op="=" label="One-time cost" kind="sub" note={`${k(teamCost)} team time + ${k(r.price)} price`}>
          <Num v={k(r.oneTimeCost)} kind="sub" />
        </Line>
        <Line label="Running cost a year, as a share of the price" note="licence, support and hosting">
          <Chip v={pct(pctRun)} label="running cost a year" tone={e.tone("running_cost_pct")} edit={e.setting("running_cost_pct", pctRun, "pct")} cell />
        </Line>
        <Line op="+" label="Running cost in year 1" note={`${k(r.runningCostYear)} a year × ${live} of 12 months live`}>
          <Num v={k(runYear1)} />
        </Line>
        <Line op="=" label="Year-1 cost, all in" kind="total">
          <Num v={k(r.year1Cost)} kind="total" />
        </Line>
      </Ledger>
    </Step>
  );
}

/** Under the price: what fits a company this size, with a one-click switch in the calculator. */
function PriceHint({ r }: { r: CalcResult }) {
  const ed = useContext(EditContext);
  if (r.suggestedPrice == null || r.employees == null) return null;
  const same = Math.abs(r.suggestedPrice - r.price) < 1;
  return (
    <span className={cn(!same && r.price < r.suggestedPrice * 0.75 && "text-orange-700 dark:text-orange-400")}>
      {same ? "Fits" : "Suggested"} for {fmt.int(r.employees)} employees{same ? "" : `: ${k(r.suggestedPrice)}`}
      {!same && ed && (
        <>
          {" · "}
          <button type="button" onClick={() => ed.setPrice(r.suggestedPrice!)} className="font-semibold text-accent-ink underline-offset-2 hover:underline">
            Use it
          </button>
        </>
      )}
    </span>
  );
}

export function PnlStep({ r, n }: { r: CalcResult; n: number }) {
  const e = useEdits();
  const live = 12 - r.monthsToLive;
  return (
    <Step n={n} title="Year-1 P&L" sub="What the year is worth, less the months to go live and every cost">
      <Ledger>
        <Line label="Cost savings a year" note="step 1">
          <Num v={k(r.costSavings)} />
        </Line>
        <Line op="+" label="Profit on new revenue a year" note={r.profitNewRevenue ? "step 2" : "no revenue area chosen"}>
          <Num v={k(r.profitNewRevenue)} />
        </Line>
        <Line op="=" label="Value a year, once live" kind="sub">
          <Num v={k(r.annualValue)} kind="sub" />
        </Line>
        <Line op="×" label="Months live in year 1" note={`live after ${fmt.int(r.monthsToLive)} months`}>
          <Chip v={`${live} / 12`} label="months live in year 1" tone={e.tone("months_to_live")} edit={monthsLiveEdit(e, live)} cell />
        </Line>
        <Line op="=" label="Value in year 1" kind="sub">
          <Num v={k(r.year1Value)} kind="sub" />
        </Line>
        <Line op="−" label="Year-1 cost, all in" note="step 3">
          <Num v={k(r.year1Cost)} />
        </Line>
        <Line op="=" label="Net gain, year 1" kind="total">
          <Num v={k(r.year1Profit)} kind="total" />
        </Line>
      </Ledger>
    </Step>
  );
}

export function RoiStep({ r, n }: { r: CalcResult; n: number }) {
  const e = useEdits();
  const monthlyNet = r.monthlyValue - r.runningCostYear / 12;
  const earnBack = monthlyNet > 0 ? r.oneTimeCost / monthlyNet : null;
  return (
    <Step n={n} title="ROI and payback" sub="Return on every dollar spent, and when the money comes back">
      <Ledger>
        <Line label="Net gain, year 1" note="step 4">
          <Num v={k(r.year1Profit)} />
        </Line>
        <Line op="÷" label="Year-1 cost, all in" note="step 3">
          <Num v={k(r.year1Cost)} />
        </Line>
        <Line op="=" label="Net ROI, year 1" kind="total">
          <Num v={times(r.roiYear1)} kind="total" />
        </Line>
      </Ledger>
      <div className="h-2" />
      <Ledger>
        <Line label="One-time cost" note="step 3">
          <Num v={k(r.oneTimeCost)} />
        </Line>
        <Line op="÷" label="Value a month, after running cost">
          <Num v={k(monthlyNet)} />
        </Line>
        <Line op="+" label="Months to go live">
          <Chip v={r.monthsToLive} label="months to go live" tone={e.tone("months_to_live")} edit={e.setting("months_to_live", r.monthsToLive, "num")} cell />
        </Line>
        <Line op="=" label="Payback" kind="total" note={earnBack == null ? undefined : `${fmt.one(earnBack)} months to earn back the one-time cost once live`}>
          <Num v={r.paybackMonths == null ? "–" : `${fmt.one(r.paybackMonths)} mo`} kind="total" />
        </Line>
      </Ledger>
    </Step>
  );
}

/** Years 1–3 side by side, with the running total. */
export function ThreeYearStep({ r, n, className }: { r: CalcResult; n: number; className?: string }) {
  const th = "py-2.5 px-3 text-right text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-muted";
  const td = "py-2.5 px-3 text-right tnum";
  const total = "bg-tile/70";
  return (
    <Step n={n} title="Three years" sub="Year 1 is part-year; years 2 and 3 count the full value and only the running cost" className={className}>
      <div className="-mx-5 overflow-x-auto">
        <table className="w-full min-w-[480px] text-sm">
          <thead>
            <tr className="border-b border-line">
              <th className="py-2.5 pl-5 pr-3 text-left" />
              {r.years.map((y) => (
                <th key={y.year} className={th}>Year {y.year}</th>
              ))}
              <th className={cn(th, total, "pr-5 text-ink")}>3 years</th>
            </tr>
          </thead>
          <tbody>
            <tr className="border-b border-line">
              <td className="py-2.5 pl-5 pr-3 text-ink">Value</td>
              {r.years.map((y) => <td key={y.year} className={cn(td, "text-ink")}>{k(y.value)}</td>)}
              <td className={cn(td, total, "pr-5 font-semibold text-ink")}>{k(r.threeYearValue)}</td>
            </tr>
            <tr className="border-b border-line">
              <td className="py-2.5 pl-5 pr-3 text-ink">Cost</td>
              {r.years.map((y) => <td key={y.year} className={cn(td, "text-ink-muted")}>−{k(y.cost)}</td>)}
              <td className={cn(td, total, "pr-5 font-semibold text-ink-muted")}>−{k(r.threeYearCost)}</td>
            </tr>
            <tr className="border-b-2 border-ink/70">
              <td className="py-2.5 pl-5 pr-3 font-heading font-extrabold text-ink">Net gain</td>
              {r.years.map((y) => <td key={y.year} className={cn(td, "font-heading font-extrabold text-ink")}>{k(y.net)}</td>)}
              <td className={cn(td, total, "pr-5 font-heading text-lg font-black text-accent-ink")}>{k(r.threeYearNet)}</td>
            </tr>
            <tr>
              <td className="py-2.5 pl-5 pr-3 text-ink-muted">Running total</td>
              {r.years.map((y) => <td key={y.year} className={cn(td, "text-ink-muted")}>{k(y.cumulative)}</td>)}
              <td className={cn(td, total, "pr-5 text-ink-muted")}>ROI {times(r.roi3y)}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p className="text-[11px] text-ink-muted">No growth or price rises assumed.</p>
    </Step>
  );
}

export function CostPerEmployeeStep({ r, n }: { r: CalcResult; n?: number }) {
  const e = useEdits();
  const bls = Math.abs(r.costPerHour - DEFAULT_SETTINGS.cost_per_hour) < 0.005;
  return (
    <Step n={n} title="How cost per employee is calculated">
      <Chain>
        <Chip v={`$${r.costPerHour.toFixed(2)}`} label="employer cost per hour" tone={e.tone("cost_per_hour")} edit={e.setting("cost_per_hour", r.costPerHour, "usd")} />
        <Op>×</Op>
        <Chip v={fmt.int(r.hoursYear)} label="hours a year (40 × 52)" tone={e.tone("work_hours_year")} edit={e.setting("work_hours_year", r.hoursYear, "num")} />
        <Op>=</Op>
        <Chip v={fmt.usd(r.costPerEmployee)} label="per employee a year" tone="final" />
        {bls && (
          <>
            <span className="px-2 text-ink-muted">·</span>
            <Chip v="$32.82" label="wages and salaries" tone="public" />
            <Op>+</Op>
            <Chip v="$14.07" label="benefits" tone="public" />
            <Op>=</Op>
            <Chip v="$46.89" label="per hour" tone="public" />
          </>
        )}
      </Chain>
      {bls ? (
        <p className="text-[11px] leading-snug text-ink-muted">
          Source: US Bureau of Labor Statistics, June 2026. Average for all US private-sector workers, salary plus benefits (health insurance, paid
          leave, retirement). It is a government fact, so the AE never needs the prospect&apos;s salaries. It is on the safe side: full-time workers
          alone cost $54.00 an hour, about $112k a year.
        </p>
      ) : (
        <p className="text-xs text-ink-muted">Cost per hour is set in Settings.</p>
      )}
    </Step>
  );
}

// ---------- Where each "time saved by AI" % comes from -------------------------

const PCT_SOURCES: { key: SettingKey; usedFor: string; source: string }[] = [
  { key: "cut_estimating", usedFor: "Estimating (B1)", source: "TechJays CEO Coaching partner page: 70% reduction in overall estimating time" },
  { key: "cut_win_rate", usedFor: "Win rate (B2)", source: "Same page: 27% improvement in win rates from streamlined, automated estimation" },
  { key: "cut_reporting", usedFor: "Reporting (B6), site roll-ups (B10), executive reporting (B15)", source: "Same page: about 80% time saved on approvals and reporting functions" },
  { key: "cut_documents", usedFor: "Documents (B3), marketing content (B13)", source: "TechJays' own workbook: proposal decks went from 11 hours to 3 hours, so (11 − 3) ÷ 11 = 72.7%" },
  { key: "cut_default", usedFor: "Coordination, invoicing, service inbox, HR, dispatch, engineering documents, IT helpdesk, contract review (B4, B5, B7, B8, B9, B11, B12, B14)", source: "Our placeholder: no TechJays number exists yet" },
];

export function PctSources({ settings, company }: { settings: Record<string, number>; company: string }) {
  const get = (key: SettingKey) => settings[key] ?? DEFAULT_SETTINGS[key];
  const safety = get("safety_cut");
  return (
    <section className="card p-0 md:p-0">
      <div className="p-5 pb-3">
        <h3 className="font-heading text-[17px] font-extrabold leading-tight text-ink">Where each AI time cut comes from</h3>
        <p className="mt-0.5 text-xs text-ink-muted">TechJays&apos; published results, with the source for each one</p>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[420px] text-xs">
          <thead>
            <tr className="border-y border-line text-left text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-muted">
              <th className="px-5 py-2">AI cut</th>
              <th className="px-2 py-2">Used for</th>
              <th className="px-5 py-2">Source</th>
            </tr>
          </thead>
          <tbody>
            {PCT_SOURCES.map((p) => {
              const v = get(p.key);
              const isDefault = Math.abs(v - DEFAULT_SETTINGS[p.key]) < 0.0005;
              return (
                <tr key={p.key} className="border-b border-line align-top">
                  <td
                    className={cn(
                      "px-5 py-2 font-heading text-sm font-extrabold tnum",
                      settingTone(p.key) === "techjays" ? "text-violet-700 dark:text-violet-300" : "text-orange-600",
                    )}
                  >
                    {pct(v)}
                  </td>
                  <td className="px-2 py-2 text-ink">{p.usedFor}</td>
                  <td className="px-5 py-2 text-ink-muted">{isDefault ? p.source : "Changed in Settings"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="px-5 pb-4 pt-2 text-[11px] text-ink-muted">
        Each % is multiplied by the {safety} safety cut before use, e.g. estimating {pct(get("cut_estimating"))} × {safety} ={" "}
        {pct(get("cut_estimating") * safety)} time saved for {company}.
      </p>
    </section>
  );
}

// ---------- Credibility check -------------------------------------------------

/** What the caps changed and anything a CFO would question, shown to the AE above the steps. */
export function CredibilityPanel({ r }: { r: CalcResult }) {
  if (!r.flags.length && !r.caps.length) return null;
  const warn = r.flags.length > 0;
  const count = r.flags.length + r.caps.length;
  return (
    <details className="group rounded-btn border border-line bg-card text-sm open:pb-3">
      <summary className="flex cursor-pointer list-none items-center gap-2 px-3 py-2 text-xs">
        {warn ? <AlertTriangle className="h-4 w-4 shrink-0 text-orange-500" /> : <ShieldCheck className="h-4 w-4 shrink-0 text-ink-muted" />}
        <span className="font-semibold text-ink">{warn ? "Check before sharing" : "Credibility caps applied"}</span>
        <span className="text-ink-muted">
          {count} {count === 1 ? "note" : "notes"} for the AE only · not shown to the CXO
        </span>
        <span className="ml-auto text-ink-muted transition group-open:rotate-90">›</span>
      </summary>
      <ul className="space-y-1 px-9 text-xs leading-relaxed">
        {r.flags.map((f) => (
          <li key={f} className="text-ink">{f}</li>
        ))}
        {r.caps.map((c) => (
          <li key={c.text} className="text-ink-muted">
            {c.text} Counted {k(c.after)} instead of {k(c.before)}.
          </li>
        ))}
      </ul>
    </details>
  );
}

/** Small print under the results: where every kind of number comes from. */
export function Footnotes({ r, company, staffLine }: { r: CalcResult; company: string; staffLine: string }) {
  const notes: [string, string][] = [
    [staffLine, `Department counts for ${company}: company data, or entered by the AE`],
    [fmt.usd(r.costPerEmployee), `BLS: $${r.costPerHour.toFixed(2)} per hour × ${fmt.int(r.hoursYear)} hours`],
    [fmt.int(r.hoursYear), "Standard full-time year: 40 hours × 52 weeks"],
    ["70%, 27%, 80%, 72.7%", "TechJays published results and internal workbook"],
    [`${r.monthsToLive} months`, `TechJays: production in under ${r.monthsToLive} months`],
    [String(r.safety), "Assumption: our safety cut; replace with TechJays' low-high results"],
    ["Time shares, $1.2M, 50%, 30%", "Assumptions: no fact source yet; replace with the prospect's numbers from the call"],
    [k(r.price), "TechJays price: the AE enters the real quote"],
    [`${pct(r.price > 0 ? r.runningCostYear / r.price : 0)} a year`, "Running cost (licence, support, hosting) as a share of the price: assumption until TechJays confirms"],
    [`${fmt.int(r.internalHours)} h`, "Prospect team time to set it up: assumption, confirm on the call"],
  ];
  return (
    <section className="rounded-card border border-line bg-card p-5">
      <h3 className="font-heading text-[17px] font-extrabold leading-tight text-ink">Notes on every number</h3>
      <dl className="mt-3 grid gap-x-8 text-xs md:grid-cols-2">
        {notes.map(([a, b]) => (
          <div key={a} className="flex gap-4 border-b border-line py-2">
            <dt className="w-36 shrink-0 font-semibold text-ink tnum">{a}</dt>
            <dd className="text-ink-muted">{b}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-3 text-[11px] text-ink-muted">Totals use unrounded values, so the parts can differ from the sums by $1k.</p>
    </section>
  );
}

/** "39, 88, 59 …" for the footnotes. */
