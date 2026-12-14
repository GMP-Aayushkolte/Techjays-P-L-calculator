"use client";
import { createContext, useContext, useState, type ReactNode } from "react";
import { cn, fmt } from "@/lib/utils";
import { DEFAULT_SETTINGS, SETTING_KIND, type CalcResult, type OutputRow, type SettingKey } from "@/lib/calculator";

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
  scenario_low: "Low scenario multiplier",
  scenario_high: "High scenario multiplier",
  cap_dept_share: "Cap: most of one department AI can free",
  cap_upside_ratio: "Cap: profit on new revenue, × cost savings",
  roi_flag: "Flag a year-1 ROI above",
  productive_hours: "Productive hours a year (no longer used)",
  cost_per_hire: "Cost per hire (no longer used)",
  running_cost_pct: "Running cost a year (licence, support, hosting), % of price",
  internal_hours: "Prospect's team time to set it up",
  discount_rate: "Discount rate (no longer used)",
};

export function formatSetting(key: string, value: number, unit?: string | null) {
  if (key === "cost_per_hour") return `$${value.toFixed(2)}`;
  if (unit === "USD" || key === "cost_per_hire" || key === "bookings_per_rep") return fmt.usd(value);
  if (unit === "h/yr" || key === "productive_hours" || key === "work_hours_year" || key === "internal_hours") return `${fmt.int(value)} h`;
  if (key === "months_to_live") return `${value} months`;
  if (key === "roi_flag") return `${value}×`;
  if (key === "cap_upside_ratio") return `${value}× cost savings`;
  if (key === "safety_cut" || key.startsWith("scenario_")) return `× ${value}`;
  return fmt.pct(value * 100, (value * 100) % 1 === 0 ? 0 : 1);
}

// ---------- Colour by source --------------------------------------------------

import { inputTone, staffSummary, type Tone } from "./tones";
export { inputTone, staffSummary, type Tone };

const TONE: Record<Tone, string> = {
  prospect: "border-blue-500 bg-blue-50 text-blue-900 dark:bg-blue-950/40 dark:text-blue-100",
  ae: "border-dashed border-blue-500 bg-card text-blue-900 dark:text-blue-100",
  public: "border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-100",
  techjays: "border-violet-200 bg-violet-50 text-violet-900 dark:border-violet-800 dark:bg-violet-950/40 dark:text-violet-100",
  assumption: "border-dashed border-orange-400 bg-orange-50 text-orange-900 dark:bg-orange-950/40 dark:text-orange-100",
  result: "border-tj-navy bg-tj-navy text-white dark:border-white dark:bg-white dark:text-black",
  final: "border-rose-500 bg-rose-500 text-white",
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

function Chip({ v, label, tone, edit }: { v: ReactNode; label: string; tone: Tone; edit?: ChipEdit }) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState("");
  const box = cn("inline-flex min-w-[52px] flex-col items-center rounded-md border px-2 py-1 text-center", TONE[tone]);
  const caption = <span className="text-[9px] leading-tight opacity-80">{label}</span>;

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
    /** Tone of a setting: blue dashed once the AE changed it for this calculator. */
    tone: (key: SettingKey, base?: Tone): Tone => (ed?.overridden.has(key) ? "ae" : base ?? settingTone(key)),
    ed,
  };
}

function Op({ children }: { children: ReactNode }) {
  return <span className="text-sm font-semibold text-ink-muted">{children}</span>;
}

function Chain({ children }: { children: ReactNode }) {
  return <div className="flex flex-wrap items-center gap-1">{children}</div>;
}

function Step({ n, title, proof, children }: { n: number | string; title: string; proof?: string; children: ReactNode }) {
  return (
    <section className="rounded-card border border-line bg-card p-4">
      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
        <span className="flex h-5 w-5 shrink-0 items-center justify-center self-center rounded-full bg-tj-navy text-[11px] font-bold text-white dark:bg-white dark:text-black">
          {n}
        </span>
        <h3 className="font-heading text-base font-extrabold text-ink">{title}</h3>
        {proof && <span className="text-[11px] text-ink-muted">proof: {proof}</span>}
      </div>
      <div className="mt-2.5 space-y-1.5">{children}</div>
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
const two = (v: number) => (Number.isFinite(v) ? v.toFixed(2) : "–");

// ---------- Step labels -------------------------------------------------------

const DEPT_NOUN: Record<string, string> = {
  dept_estimating: "estimators",
  dept_admin: "admin staff",
  dept_sales: "sales people",
  dept_finance: "finance staff",
  dept_customer_service: "service staff",
  dept_hr: "HR staff",
  dept_operations: "operations staff",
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
};

/** Step numbers: 1 is the staff table, then one per ticked area in B-order. */
export function stepNumbers(r: CalcResult): Record<string, number> {
  const out: Record<string, number> = {};
  r.rows.filter((x) => x.inPitch).forEach((x, i) => (out[x.id] = i + 2));
  return out;
}

export const stepTitle = (id: string) => STEP_TITLE[id] ?? id;

// ---------- Steps -------------------------------------------------------------

/** Colour of each department count, keyed by department field. */
export type StaffTone = Record<string, Tone>;

function AreaStep({ row, r, n, staffTone, scenario }: { row: OutputRow; r: CalcResult; n: number; staffTone: StaffTone; scenario: string }) {
  const e = useEdits();
  const title = `${stepTitle(row.id)} (${row.id})`;
  const cut = CUT_OF[row.id];
  const share = SHARE_OF[row.id];
  const scale = r.scenarioFactor || 1;
  // A low/high scenario scales the TechJays %, so it is no longer the published figure.
  const aiTone: Tone = scenario === "base" ? e.tone(cut) : e.tone(cut, "assumption");
  const staffChip = (
    <Chip
      v={row.staff ? fmt.int(row.staff) : "–"}
      label={DEPT_NOUN[row.dept]}
      tone={staffTone[row.dept] ?? "missing"}
      edit={e.input(row.dept, row.staff || null)}
    />
  );
  const safety = <Chip v={row.safety} label="safety cut" tone={e.tone("safety_cut", "assumption")} edit={e.setting("safety_cut", row.safety, "num")} />;
  const hoursYear = (label: string) => (
    <Chip v={fmt.int(r.hoursYear)} label={label} tone={e.tone("work_hours_year")} edit={e.setting("work_hours_year", r.hoursYear, "num")} />
  );

  if (row.basis === "missing") {
    return (
      <Step n={n} title={title} proof={PROOF[row.id]}>
        <Chain>
          {staffChip}
          <span className="text-xs text-ink-muted">No {DEPT_NOUN[row.dept] ?? "staff"} count yet: click the box to enter it.</span>
        </Chain>
      </Step>
    );
  }

  if (row.kind === "revenue") {
    return (
      <Step n={n} title={title} proof={PROOF[row.id]}>
        <Chain>
          {row.basis === "discovery" ? (
            <>
              <Chip v={fmt.int(row.estimates)} label="bids a year" tone="ae" edit={e.input("estimates_per_year", row.estimates)} />
              <Op>×</Op>
              <Chip v={k(row.jobValue ?? 0)} label="average job value" tone="ae" edit={e.input("avg_job_value", row.jobValue, "usd")} />
              <Op>×</Op>
              {row.winTarget != null ? (
                <>
                  <Chip v={`${fmt.one(row.winTarget)}%`} label="target win rate" tone="ae" edit={e.input("target_win_rate_pct", row.winTarget)} />
                  <Op>−</Op>
                  <Chip v={`${fmt.one(row.winNow)}%`} label="current win rate" tone="ae" edit={e.input("win_rate_pct", row.winNow)} />
                </>
              ) : (
                <>
                  <Chip v={`${fmt.one(row.winNow)}%`} label="current win rate" tone="ae" edit={e.input("win_rate_pct", row.winNow)} />
                  <Op>×</Op>
                  <Chip v={pct(row.ai)} label="better win rate" tone={aiTone} edit={e.setting("cut_win_rate", row.ai, "pct", scale)} />
                  <Op>×</Op>
                  {safety}
                </>
              )}
            </>
          ) : (
            <>
              {staffChip}
              <Op>×</Op>
              <Chip v={k(row.perPerson)} label="sales per person a year" tone={e.tone("bookings_per_rep")} edit={e.setting("bookings_per_rep", row.perPerson, "usd")} />
              <Op>×</Op>
              <Chip v={pct(row.bidShare)} label="share won by bidding" tone={e.tone("bid_share")} edit={e.setting("bid_share", row.bidShare, "pct")} />
              <Op>×</Op>
              <Chip v={pct(row.ai)} label="better win rate" tone={aiTone} edit={e.setting("cut_win_rate", row.ai, "pct", scale)} />
              <Op>×</Op>
              {safety}
            </>
          )}
          <Op>=</Op>
          <Chip v={k(row.newRevenue)} label="new revenue" tone="result" />
          <Op>→</Op>
          <Chip v={pct(row.margin)} label="profit margin" tone={e.tone("gross_margin")} edit={e.setting("gross_margin", row.margin, "pct")} />
          <Op>=</Op>
          <Chip v={k(row.profitPerYear)} label="profit a year" tone={row.capFactor < 1 ? "result" : "final"} />
        </Chain>
        <CapLine row={row} raw={row.profitPerYear} />
      </Step>
    );
  }

  return (
    <Step n={n} title={title} proof={PROOF[row.id]}>
      <Chain>
        {row.basis === "discovery" ? (
          <>
            <Chip v={fmt.int(row.estimates)} label="estimates a year" tone="ae" edit={e.input("estimates_per_year", row.estimates)} />
            <Op>×</Op>
            <Chip v={`${fmt.int(row.minutes)} min`} label="per estimate" tone="ae" edit={e.input("minutes_per_estimate", row.minutes)} />
            <Op>÷</Op>
            <Chip v={60} label="minutes an hour" tone="public" />
          </>
        ) : (
          <>
            {staffChip}
            <Op>×</Op>
            {hoursYear("work hours a year")}
            <Op>×</Op>
            <Chip v={pct(row.share)} label={SHARE_NOUN[row.id]} tone={e.tone(share)} edit={e.setting(share, row.share, "pct")} />
          </>
        )}
        <Op>×</Op>
        <Chip v={pct(row.ai)} label="time cut by AI" tone={aiTone} edit={e.setting(cut, row.ai, "pct", scale)} />
        <Op>×</Op>
        {safety}
        <Op>=</Op>
        <Chip v={hours(row.hoursSaved)} label="hours saved" tone="result" />
      </Chain>
      <Chain>
        <Chip v={hours(row.hoursSaved)} label="hours saved" tone="result" />
        <Op>÷</Op>
        {hoursYear("hours per person")}
        <Op>=</Op>
        <Chip v={two(row.people)} label="people" tone="result" />
        <Op>×</Op>
        <Chip
          v={fmt.usd(r.costPerEmployee)}
          label="cost per employee"
          tone={e.tone("cost_per_hour")}
          edit={e.setting("cost_per_hour", r.costPerEmployee, "usd", r.hoursYear || 1)}
        />
        <Op>=</Op>
        <Chip v={k(row.savedPerYear)} label="saved a year" tone={row.capFactor < 1 ? "result" : "final"} />
      </Chain>
      <CapLine row={row} raw={row.savedPerYear} />
    </Step>
  );
}

/** Shown under an area when a credibility cap lowered what it counts. */
function CapLine({ row, raw }: { row: OutputRow; raw: number }) {
  if (row.capFactor >= 1) return null;
  return (
    <Chain>
      <Chip v={k(raw)} label={row.kind === "hours" ? "saved a year" : "profit a year"} tone="result" />
      <Op>×</Op>
      <Chip v={`${Math.round(row.capFactor * 100)}%`} label="credibility cap" tone="assumption" />
      <Op>=</Op>
      <Chip v={k(row.counted)} label="counted" tone="final" />
    </Chain>
  );
}

export function AreaSteps({
  r,
  staffTone,
  scenario,
  onProject,
}: {
  r: CalcResult;
  staffTone: StaffTone;
  scenario: string;
  onProject?: () => void;
}) {
  const nums = stepNumbers(r);
  const on = r.rows.filter((x) => x.inPitch);
  if (!on.length) {
    return (
      <section className="rounded-card border border-dashed border-ink-muted/50 bg-card p-4 text-sm text-ink-muted">
        No areas ticked yet.{" "}
        {onProject ? (
          <button type="button" onClick={onProject} className="font-semibold text-accent-ink hover:underline">
            Choose what the project covers
          </button>
        ) : (
          "Tick what the project covers"
        )}{" "}
        to see how the savings are calculated.
      </section>
    );
  }
  return (
    <>
      {on.map((row) => (
        <AreaStep key={row.id} row={row} r={r} n={nums[row.id]} staffTone={staffTone} scenario={scenario} />
      ))}
    </>
  );
}

export function PnlStep({ r, n }: { r: CalcResult; n: number }) {
  const e = useEdits();
  const hoursRows = r.rows.filter((x) => x.inPitch && x.kind === "hours" && x.basis !== "missing");
  return (
    <Step n={n} title="Add up the P&L">
      <Chain>
        {hoursRows.map((x, i) => (
          <span key={x.id} className="contents">
            {i > 0 && <Op>+</Op>}
            <Chip v={k(x.counted)} label={x.id} tone="result" />
          </span>
        ))}
        {hoursRows.length > 0 && (
          <>
            <Op>=</Op>
            <Chip v={k(r.costSavings)} label="cost savings" tone="result" />
            <Op>+</Op>
          </>
        )}
        <Chip v={k(r.profitNewRevenue)} label="profit on new revenue" tone="result" />
        <Op>=</Op>
        <Chip v={k(r.annualValue)} label="annual value" tone="result" />
      </Chain>
      <Chain>
        <Chip v={k(r.annualValue)} label="annual value" tone="result" />
        <Op>×</Op>
        <Chip
          v={`${12 - r.monthsToLive} / 12`}
          label="months live in year 1"
          tone={e.tone("months_to_live")}
          edit={e.ed ? { value: 12 - r.monthsToLive, kind: "num", onSave: (v) => e.ed!.setSetting("months_to_live", v == null ? null : Math.max(0, 12 - v)) } : undefined}
        />
        <Op>=</Op>
        <Chip v={k(r.year1Value)} label="year-1 value" tone="result" />
        <Op>−</Op>
        <Chip v={k(r.year1Cost)} label="year-1 cost (full)" tone="result" />
        <Op>=</Op>
        <Chip v={k(r.year1Profit)} label="year-1 profit impact" tone="final" />
      </Chain>
    </Step>
  );
}

export function RoiStep({ r, n }: { r: CalcResult; n: number }) {
  const e = useEdits();
  return (
    <Step n={n} title="ROI and payback">
      <Chain>
        <Chip v={k(r.year1Profit)} label="year-1 profit" tone="result" />
        <Op>÷</Op>
        <Chip v={k(r.year1Cost)} label="year-1 cost" tone="result" />
        <Op>=</Op>
        <Chip v={r.roiYear1 == null ? "–" : `${fmt.one(r.roiYear1)}×`} label="net ROI, year 1" tone="final" />
      </Chain>
      <Chain>
        <Chip v={r.monthsToLive} label="months to go live" tone={e.tone("months_to_live")} edit={e.setting("months_to_live", r.monthsToLive, "num")} />
        <Op>+</Op>
        <Chip v={k(r.oneTimeCost)} label="one-time cost" tone="result" />
        <Op>÷</Op>
        <Chip v={k(r.monthlyValue - r.runningCostYear / 12)} label="value a month, after running cost" tone="result" />
        <Op>=</Op>
        <Chip v={r.paybackMonths == null ? "–" : `${fmt.one(r.paybackMonths)} mo`} label="payback" tone="final" />
      </Chain>
    </Step>
  );
}

/** The full cost a CFO counts: price, the prospect's own team time, and the yearly running cost. */
export function CostStep({ r, n }: { r: CalcResult; n: number }) {
  const e = useEdits();
  const pctRun = r.price > 0 ? r.runningCostYear / r.price : 0;
  const live = 12 - r.monthsToLive;
  return (
    <Step n={n} title="The full cost">
      <Chain>
        <Chip v={k(r.price)} label="TechJays price" tone="assumption" edit={e.price(r.price)} />
        <Op>+</Op>
        <Chip v={`${fmt.int(r.internalHours)} h`} label="prospect team time" tone={e.tone("internal_hours")} edit={e.setting("internal_hours", r.internalHours, "num")} />
        <Op>×</Op>
        <Chip v={`$${r.costPerHour.toFixed(2)}`} label="cost per hour" tone={e.tone("cost_per_hour")} />
        <Op>=</Op>
        <Chip v={k(r.oneTimeCost)} label="one-time cost" tone="result" />
      </Chain>
      <Chain>
        <Chip v={k(r.price)} label="price" tone="assumption" />
        <Op>×</Op>
        <Chip v={pct(pctRun)} label="running cost a year" tone={e.tone("running_cost_pct")} edit={e.setting("running_cost_pct", pctRun, "pct")} />
        <Op>=</Op>
        <Chip v={k(r.runningCostYear)} label="licence, support, hosting a year" tone="result" />
        <Op>×</Op>
        <Chip v={`${live} / 12`} label="months live in year 1" tone={e.tone("months_to_live")} />
        <Op>+</Op>
        <Chip v={k(r.oneTimeCost)} label="one-time cost" tone="result" />
        <Op>=</Op>
        <Chip v={k(r.year1Cost)} label="year-1 cost" tone="final" />
      </Chain>
    </Step>
  );
}

/** Years 1–3 side by side, with the running total. */
export function ThreeYearStep({ r, n }: { r: CalcResult; n: number }) {
  return (
    <Step n={n} title="Three years">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[420px] text-xs">
          <thead>
            <tr className="border-b border-line text-left text-ink-muted">
              <th className="py-1 pr-2 font-medium" />
              {r.years.map((y) => (
                <th key={y.year} className="py-1 px-2 text-right font-medium">Year {y.year}</th>
              ))}
              <th className="py-1 pl-2 text-right font-semibold text-ink">3 years</th>
            </tr>
          </thead>
          <tbody className="tnum">
            <tr className="border-b border-line">
              <td className="py-1 pr-2 text-ink-muted">Value</td>
              {r.years.map((y) => <td key={y.year} className="py-1 px-2 text-right text-ink">{k(y.value)}</td>)}
              <td className="py-1 pl-2 text-right font-semibold text-ink">{k(r.threeYearValue)}</td>
            </tr>
            <tr className="border-b border-line">
              <td className="py-1 pr-2 text-ink-muted">Cost</td>
              {r.years.map((y) => <td key={y.year} className="py-1 px-2 text-right text-ink">−{k(y.cost)}</td>)}
              <td className="py-1 pl-2 text-right font-semibold text-ink">−{k(r.threeYearCost)}</td>
            </tr>
            <tr className="border-b border-line">
              <td className="py-1 pr-2 font-semibold text-ink">Net</td>
              {r.years.map((y) => <td key={y.year} className="py-1 px-2 text-right font-semibold text-ink">{k(y.net)}</td>)}
              <td className="py-1 pl-2 text-right font-extrabold text-rose-600">{k(r.threeYearNet)}</td>
            </tr>
            <tr>
              <td className="py-1 pr-2 text-ink-muted">Running total</td>
              {r.years.map((y) => <td key={y.year} className="py-1 px-2 text-right text-ink-muted">{k(y.cumulative)}</td>)}
              <td className="py-1 pl-2 text-right text-ink-muted">ROI {r.roi3y == null ? "–" : `${fmt.one(r.roi3y)}×`}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p className="text-[11px] text-ink-muted">Years 2 and 3 count the full annual value and only the running cost. No growth or price rises assumed.</p>
    </Step>
  );
}

export function CostPerEmployeeStep({ r, n }: { r: CalcResult; n: number }) {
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
  { key: "cut_reporting", usedFor: "Reporting (B6), site roll-ups (B10)", source: "Same page: about 80% time saved on approvals and reporting functions" },
  { key: "cut_documents", usedFor: "Documents (B3)", source: "TechJays' own workbook: proposal decks went from 11 hours to 3 hours, so (11 − 3) ÷ 11 = 72.7%" },
  { key: "cut_default", usedFor: "Coordination, invoicing, service inbox, HR, dispatch (B4, B5, B7, B8, B9)", source: "Our placeholder: no TechJays number exists yet" },
];

export function PctSources({ settings, company }: { settings: Record<string, number>; company: string }) {
  const get = (key: SettingKey) => settings[key] ?? DEFAULT_SETTINGS[key];
  const safety = get("safety_cut");
  return (
    <section className="card p-0 md:p-0">
      <div className="p-4 pb-2">
        <h3 className="font-heading text-base font-extrabold text-ink">Where each “time saved by AI” % comes from</h3>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[420px] text-xs">
          <thead>
            <tr className="border-y border-line text-left text-xs text-ink-muted">
              <th className="px-4 py-1.5 font-medium">AI time saved</th>
              <th className="px-2 py-1.5 font-medium">Used for</th>
              <th className="px-4 py-1.5 font-medium">Source</th>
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
                      "px-4 py-1.5 font-heading text-sm font-extrabold tnum",
                      settingTone(p.key) === "techjays" ? "text-violet-700 dark:text-violet-300" : "text-orange-600",
                    )}
                  >
                    {pct(v)}
                  </td>
                  <td className="px-2 py-1.5 text-ink">{p.usedFor}</td>
                  <td className="px-4 py-1.5 text-ink-muted">{isDefault ? p.source : "Changed in Settings"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="px-4 pb-3 pt-2 text-[11px] text-ink-muted">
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
  return (
    <section className={cn("rounded-card border p-3.5 text-sm", r.flags.length ? "border-rose-300 bg-rose-50 dark:bg-rose-950/30" : "border-orange-300 bg-orange-50 dark:bg-orange-950/30")}>
      <p className="font-heading font-extrabold text-ink">{r.flags.length ? "Check before the CXO sees this" : "Credibility caps applied"}</p>
      <ul className="mt-1 list-disc space-y-0.5 pl-5 text-ink">
        {r.flags.map((f) => (
          <li key={f}>{f}</li>
        ))}
        {r.caps.map((c) => (
          <li key={c.text} className="text-ink-muted">
            {c.text} Counted {k(c.after)} instead of {k(c.before)}.
          </li>
        ))}
      </ul>
      <p className="mt-1 text-[11px] text-ink-muted">The caps keep the case believable. Change them in Settings.</p>
    </section>
  );
}

// ---------- Results -----------------------------------------------------------

export function ResultCards({ r }: { r: CalcResult }) {
  const hoursRows = r.rows.filter((x) => x.inPitch && x.kind === "hours" && x.basis !== "missing");
  const empty = r.annualValue === 0;
  const cards: { title: string; value: string; lines: string[]; hot?: boolean }[] = [
    {
      title: "Annual value",
      value: k(r.annualValue),
      lines: [
        `= Cost savings ${k(r.costSavings)}`,
        ...hoursRows.slice(0, 3).map((x) => `  (${x.id} ${k(x.counted)})`),
        `+ Profit on new revenue ${k(r.profitNewRevenue)}`,
      ],
    },
    {
      title: "Year-1 cost (full)",
      value: k(r.year1Cost),
      lines: [`= TechJays price ${k(r.price)}`, `+ team time ${k(r.internalCost)}`, `+ running cost ${k((r.runningCostYear * (12 - r.monthsToLive)) / 12)}`],
    },
    {
      title: "Year-1 profit impact",
      value: k(r.year1Profit),
      hot: true,
      lines: [`= Annual value × ${12 - r.monthsToLive}/12 = ${k(r.year1Value)}`, `(first ${r.monthsToLive} months go on building it)`, `− year-1 cost ${k(r.year1Cost)}`],
    },
    {
      title: "Net ROI, year 1",
      value: r.roiYear1 == null ? "–" : `${fmt.one(r.roiYear1)}×`,
      lines:
        r.roiYear1 == null
          ? ["Enter the TechJays price"]
          : [`= Year-1 profit ${k(r.year1Profit)}`, `÷ year-1 cost ${k(r.year1Cost)}`, `Every $1 spent returns $${r.roiYear1.toFixed(2)} extra`],
    },
    {
      title: "Payback",
      value: r.paybackMonths == null ? "–" : `${fmt.one(r.paybackMonths)} mo`,
      lines:
        r.paybackMonths == null
          ? ["Value never covers the running cost"]
          : [`= ${r.monthsToLive} months to go live`, `+ one-time cost ${k(r.oneTimeCost)}`, `÷ ${k(r.monthlyValue - r.runningCostYear / 12)} net value a month`],
    },
    {
      title: "3-year net gain",
      value: k(r.threeYearNet),
      lines: [`= 3-year value ${k(r.threeYearValue)}`, `− 3-year cost ${k(r.threeYearCost)}`, `3-year ROI ${r.roi3y == null ? "–" : `${fmt.one(r.roi3y)}×`}`],
    },
  ];
  return (
    <section>
      <h2 className="font-heading text-lg font-extrabold text-ink">The results and how each one is calculated</h2>
      {empty && <p className="mt-1 text-sm text-ink-muted">No value yet: tick at least one area and make sure its staff count is filled in.</p>}
      <div className="mt-2 grid gap-2.5 sm:grid-cols-3 xl:grid-cols-6">
        {cards.map((c) => (
          <div key={c.title} className={cn("rounded-card p-3.5 text-white", c.hot && !empty ? "bg-rose-500" : "bg-[#141414]")}>
            <p className={cn("font-heading text-2xl font-extrabold tnum", empty && "text-white/40")}>{empty ? "–" : c.value}</p>
            <p className="mt-1 text-sm font-semibold">{c.title}</p>
            {!empty && (
              <div className="mt-2 space-y-0.5 text-[11px] leading-snug text-white/75">
                {c.lines.map((l) => (
                  <p key={l}>{l}</p>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
    </section>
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
    <section className="space-y-3">
      <div className="grid gap-x-8 gap-y-1 text-[11px] text-ink sm:grid-cols-2 xl:grid-cols-3">
        {notes.map(([a, b]) => (
          <p key={a}>
            <strong className="font-semibold">{a}</strong> <span className="text-ink-muted">{b}</span>
          </p>
        ))}
      </div>
      <p className="text-[11px] text-ink-muted">Totals use unrounded values, so the parts can differ from the sums by $1k.</p>
    </section>
  );
}

/** "39, 88, 59 …" for the footnotes. */
