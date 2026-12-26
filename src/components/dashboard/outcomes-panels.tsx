"use client";
import { createContext, useContext, useRef, useState, type ReactNode } from "react";
import { AlertTriangle, ArrowRight, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn, fmt } from "@/lib/utils";
import { CountUp, Flash, Pulse } from "@/components/motion/motion";
import { Bar } from "@/components/motion/reveal";
import { playLiquidLight } from "@/components/motion/liquid-light";
import {
  DEFAULT_SETTINGS,
  SETTING_KIND,
  USE_CASES,
  costToday,
  deptRateKey,
  type CalcResult,
  type OutputRow,
  type SettingKey,
} from "@/lib/calculator";

// ---------- Colour by source --------------------------------------------------

import { inputTone, type Tone } from "./tones";
import { rateLabel, teamRates } from "@/lib/regions";
export { inputTone, type Tone };

const TONE: Record<Tone, string> = {
  prospect: "border-accent bg-tile text-accent-ink",
  ae: "border-dashed border-accent bg-card text-accent-ink",
  public:
    "border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-100",
  techjays:
    "border-violet-200 bg-violet-50 text-violet-900 dark:border-violet-800 dark:bg-violet-950/40 dark:text-violet-100",
  assumption: "border-dashed border-orange-400 bg-orange-50 text-orange-900 dark:bg-orange-950/40 dark:text-orange-100",
  result: "border-tj-navy bg-tj-navy text-white dark:border-white dark:bg-white dark:text-black",
  final: "border-accent bg-accent text-on-accent",
  missing: "border-dashed border-ink-muted/50 bg-card text-ink-muted",
  yours: "border-[#4048C8] bg-[#4048C8] text-white",
};

const LEGEND: { tone: Tone; label: string }[] = [
  { tone: "prospect", label: "Prospect fact (company data)" },
  { tone: "ae", label: "Entered by the AE" },
  { tone: "public", label: "Public fact (US government, BLS)" },
  { tone: "techjays", label: "Techjays fact (published or internal)" },
  { tone: "assumption", label: "Assumption, to replace" },
  { tone: "result", label: "Result" },
];

const settingTone = (key: SettingKey): Tone => SETTING_KIND[key];

export function Swatch({ tone }: { tone: Tone }) {
  return <span className={cn("inline-block h-3 w-3 shrink-0 rounded-[3px] border", TONE[tone])} aria-hidden />;
}

/** What clients read instead of the AE's wording, on pages where nothing can be edited. */
const CLIENT_LABEL: Partial<Record<Tone, string>> = {
  prospect: "Your company data",
  ae: "Entered by Techjays",
  assumption: "Assumption, to confirm with you",
};

export function Legend() {
  const ed = useContext(EditContext);
  const client = !ed || ed.client;
  const items = ed?.client ? [{ tone: "yours" as const, label: "Changed by you" }, ...LEGEND] : LEGEND;
  return (
    <div className="flex flex-wrap gap-x-5 gap-y-1.5 text-xs text-ink">
      {items.map((l) => (
        <span key={l.tone} className="inline-flex items-center gap-1.5">
          <Swatch tone={l.tone} /> {(client && CLIENT_LABEL[l.tone]) || l.label}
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

/** Lets the dashboard and a prospect's link make chips editable; the share page leaves it empty (read-only). */
export interface Editor {
  /** A setting, or a per-team override such as `rate:<dept>` (a team's cost per hour). */
  setSetting: (key: SettingKey | `rate:${string}`, v: number | null) => void;
  setInput: (field: string, v: number | null) => void;
  overridden: Set<string>;
  /** Set on a prospect's own link: client wording, and only the numbers canEdit allows can change. */
  client?: boolean;
  canEdit?: (key: string) => boolean;
}
export const EditContext = createContext<Editor | null>(null);

const toText = (e: ChipEdit) =>
  e.value == null
    ? ""
    : e.kind === "pct"
      ? String(Math.round(e.value * 100 * 100) / 100)
      : String(Math.round(e.value * 100) / 100);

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
        <span className="font-heading text-sm font-bold leading-tight tnum">{v}</span>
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
        <span className="flex items-center gap-0.5 font-heading text-sm font-bold leading-tight">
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
      <span className="font-heading text-sm font-bold leading-tight tnum">{v}</span>
      {caption}
    </button>
  );
}

/** Edit helpers for a step: undefined on read-only pages. */
function useEdits() {
  const ed = useContext(EditContext);
  const may = (key: string) => !!ed && (ed.canEdit?.(key) ?? true);
  return {
    /** A setting chip: shows `shown`, stores `shown ÷ scale` (e.g. a scenario-scaled AI %). */
    setting: (key: SettingKey, shown: number, kind: ChipEdit["kind"], scale = 1): ChipEdit | undefined =>
      ed && may(key)
        ? { value: shown, kind, onSave: (v) => ed.setSetting(key, v == null ? null : v / scale) }
        : undefined,
    input: (field: string, value: number | null, kind: ChipEdit["kind"] = "num"): ChipEdit | undefined =>
      ed && may(field) ? { value, kind, onSave: (v) => ed.setInput(field, v) } : undefined,
    /** Tone of a setting: dashed once the AE changed it for this calculator. */
    tone: (key: SettingKey, base?: Tone): Tone =>
      ed?.overridden.has(key) ? (ed.client ? "yours" : "ae") : (base ?? settingTone(key)),
    /** Tone of a number from the call: the prospect's own once they change it. */
    typed: (field: string): Tone => (ed?.client && ed.overridden.has(field) ? "yours" : "ae"),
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
    <section
      className={cn(
        "rounded-card border border-line bg-card p-5 transition-shadow duration-300 hover:shadow-card",
        className,
      )}
    >
      <header className="flex flex-wrap items-center gap-x-3 gap-y-1">
        {n != null && (
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-tj-navy text-xs font-bold text-white dark:bg-white dark:text-black">
            {n}
          </span>
        )}
        <div className="min-w-0">
          <h3 className="font-heading text-[17px] font-bold leading-tight text-ink">{title}</h3>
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

const PROOF: Record<string, string> = {
  B1: "Vortex, Specialty Pipes & Tubes, Cowboy Logistics",
  B2: "ACCO bidding platform",
  B3: "ACCO submittals, Techjays deck system",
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

// ---------- Steps -------------------------------------------------------------

/** Colour of each department count, keyed by department field. */
export type StaffTone = Record<string, Tone>;

/** Step 2: profit from a higher win rate, laid out as a statement. */
/** Step 1: every hours-saving area in one aligned table, still editable number by number. */
function HoursTable({ r, staffTone, scenario }: { r: CalcResult; staffTone: StaffTone; scenario: string }) {
  const e = useEdits();
  const rows = r.rows.filter((x) => x.inPitch && x.kind === "hours").sort((a, b) => b.counted - a.counted);
  const scale = r.scenarioFactor || 1;
  const live = rows.filter((x) => x.basis !== "missing");
  const totalHours = live.reduce((a, x) => a + x.hoursSaved * x.capFactor, 0);
  const totalCost = live.reduce((a, x) => a + costToday(x, r), 0);
  const maxCounted = Math.max(1, ...live.map((x) => x.counted));
  const cell = "w-[84px]";
  return (
    <Step
      title="Hours saved by AI, area by area"
      sub={`Each row: staff × work hours × time on the task × AI time cut × safety cut.${e.ed?.client ? " Click a number under Staff in team or Time on task, or a cost per hour, to change it." : e.ed ? " Click any coloured number to change it." : ""}`}
    >
      <div className="flex flex-wrap items-center gap-x-1.5 gap-y-2 rounded-lg border border-line bg-bg px-3 py-2.5 text-xs text-ink-muted">
        <span className="mr-1 font-semibold text-ink">Same for every row</span>
        <Chip
          v={`${fmt.int(r.hoursYear)} h`}
          label="work hours a year"
          tone={e.tone("work_hours_year")}
          edit={e.setting("work_hours_year", r.hoursYear, "num")}
        />
        <Chip
          v={r.safety}
          label="safety cut"
          tone={e.tone("safety_cut", "assumption")}
          edit={e.setting("safety_cut", r.safety, "num")}
        />
        <span className="ml-1">
          Current spend = staff × {fmt.int(r.hoursYear)} h × time on task × cost per hour · Saved a year = hours saved ×
          cost per hour
          {r.mixedRates ? " (each team's own rate)" : ` ($${r.costPerHour.toFixed(2)})`}
        </span>
      </div>
      <div className="-mx-5 overflow-x-auto">
        <table className="w-full min-w-[940px] text-sm">
          <thead>
            <tr className="border-b border-line text-left font-mono text-[10.5px] font-medium uppercase tracking-[0.14em] text-ink-muted">
              <th className="py-2 pl-5 pr-3">Area</th>
              <th className="px-2 py-2 text-center">Staff in team</th>
              <th className="px-2 py-2 text-center">Time on task</th>
              <th className="px-3 py-2 text-right">Current spend</th>
              <th className="px-2 py-2 text-center">AI time cut</th>
              <th className="px-3 py-2 text-right">Hours saved</th>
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
                <tr
                  key={row.id}
                  className="border-b border-line align-middle transition-colors last:border-0 even:bg-tile/45 hover:bg-bg/60"
                >
                  <td className="py-2.5 pl-5 pr-3">
                    <div className="flex items-center gap-2.5">
                      <span className="w-9 shrink-0 rounded bg-tile text-center px-1.5 py-0.5 text-[10px] font-bold text-ink-muted">
                        {row.id}
                      </span>
                      <div>
                        <p className="font-semibold leading-tight text-ink">{areaName(row.id)}</p>
                        <p className="mt-0.5 text-[11px] leading-tight text-ink-muted">
                          {DEPT_NOUN[row.dept]?.replace(/^./, (c) => c.toUpperCase())}
                          {row.basis === "discovery"
                            ? " · estimates × minutes from the call"
                            : ` · ${SHARE_NOUN[row.id]}`}
                        </p>
                        {PROOF[row.id] && (
                          <p className="text-[11px] leading-tight text-ink-muted">Proof: {PROOF[row.id]}</p>
                        )}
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
                          <Chip
                            v={fmt.int(row.estimates)}
                            label="estimates a year"
                            tone={e.typed("estimates_per_year")}
                            edit={e.input("estimates_per_year", row.estimates)}
                            className={cell}
                            compact
                          />
                        ) : (
                          staff
                        )}
                      </td>
                      <td className="px-2 py-2.5 text-center">
                        {row.basis === "discovery" ? (
                          <Chip
                            v={`${fmt.int(row.minutes)} min`}
                            label="per estimate"
                            tone={e.typed("minutes_per_estimate")}
                            edit={e.input("minutes_per_estimate", row.minutes)}
                            className={cell}
                            compact
                          />
                        ) : (
                          <Chip
                            v={pct(row.share)}
                            label={SHARE_NOUN[row.id]}
                            tone={e.tone(share)}
                            edit={e.setting(share, row.share, "pct")}
                            className={cell}
                            compact
                          />
                        )}
                      </td>
                      {/* Current spend on this work, before AI: hours on the task × the team's cost per hour. */}
                      <td className="px-3 py-2.5 text-right tnum text-ink">
                        <Flash value={k(costToday(row, r))} className="px-1 -mx-1">
                          <span className="font-semibold">{k(costToday(row, r))}</span>
                        </Flash>
                        {e.ed?.client ? (
                          <span className="mt-1 flex flex-col items-end">
                            <RateChip row={row} />
                          </span>
                        ) : (
                          <p className="text-[10px] leading-tight text-ink-muted">
                            at ${row.rate.toFixed(2)}/h ·{" "}
                            {!e.ed && row.rateFrom === "set" ? "set by Techjays" : RATE_FROM[row.rateFrom]}
                          </p>
                        )}
                      </td>
                      <td className="px-2 py-2.5 text-center">
                        <Chip
                          v={pct(row.ai)}
                          label="time cut by AI"
                          tone={aiTone}
                          edit={e.setting(cut, row.ai, "pct", scale)}
                          className={cell}
                          compact
                        />
                      </td>
                      <td className="px-3 py-2.5 text-right tnum text-ink">
                        <Flash value={hours(row.hoursSaved)} className="px-1 -mx-1">
                          {hours(row.hoursSaved)}
                        </Flash>
                      </td>
                      <td className="py-2.5 pl-3 pr-5 text-right">
                        {/* The result sits in a soft indigo-to-amber pill, so the figure reads as the row's answer. */}
                        <div
                          data-saved-pill
                          className="ml-auto w-fit min-w-[8.5rem] rounded-xl bg-[linear-gradient(100deg,rgb(104_114_255/0.05),rgb(104_114_255/0.14)_45%,rgb(227_160_60/0.14))] px-3 pb-2 pt-1.5"
                        >
                          <p className="font-heading text-base font-bold tnum text-ink">
                            <Flash value={k(row.counted)} className="px-1 -mx-1">
                              {k(row.counted)}
                            </Flash>
                            <span className="ml-1 font-sans text-[10px] font-medium text-ink-muted">/ yr</span>
                          </p>
                          {/* Share of the biggest area: glides to its new length after every edit. */}
                          <Bar value={row.counted / maxCounted} trackClassName="mt-1 h-1 w-full" />
                          {row.capFactor < 1 && (
                            <p className="text-[11px] text-orange-600">capped from {k(row.savedPerYear)}</p>
                          )}
                        </div>
                      </td>
                    </>
                  )}
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr className="border-t-2 border-ink/80 bg-bg/60">
              <td className="py-3 pl-5 pr-3 font-heading font-bold text-ink" colSpan={3}>
                Cost savings a year
              </td>
              <td className="px-3 py-3 text-right font-semibold tnum text-ink">{k(totalCost)}</td>
              <td />
              <td className="px-3 py-3 text-right font-semibold tnum text-ink">{hours(totalHours)}</td>
              <td className="py-3 pl-3 pr-5 text-right font-heading text-lg font-bold tnum text-accent-ink">
                <Pulse value={r.costSavings}>
                  <CountUp value={r.costSavings} format={(v) => (v == null ? "–" : k(v))} />
                </Pulse>
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </Step>
  );
}

/** Where a row's cost per hour came from, in a word or two. */
/**
 * A team's cost per hour as a chip the AE can click and change. The new rate is stored for the team
 * (`rate:<dept>`), so every area of that team uses it; clearing it goes back to the rate from where the
 * team's employees work (or the company rate). Under it: where the rate comes from.
 */
function RateChip({ row, className }: { row: OutputRow; className?: string }) {
  const { ed } = useEdits();
  const key = deptRateKey(row.dept) as `rate:${string}`;
  const yours = !!ed?.client && ed.overridden.has(key);
  const tone: Tone = yours
    ? "yours"
    : row.rateFrom === "set"
      ? "ae"
      : row.rateFrom === "people"
        ? "prospect"
        : "public";
  return (
    <span className="inline-flex flex-col items-end">
      <Flash value={row.rate.toFixed(2)} className="-mx-1 px-1">
        <Chip
          v={`$${row.rate.toFixed(2)}`}
          label={`Cost per hour for ${DEPT_NOUN[row.dept] ?? "this team"}`}
          tone={tone}
          edit={ed ? { value: row.rate, kind: "usd", onSave: (v) => ed.setSetting(key, v) } : undefined}
          className={className}
          compact
        />
      </Flash>
      <span className="mt-0.5 text-[10px] leading-tight text-ink-muted">
        {yours ? "changed by you" : ed?.client && row.rateFrom === "set" ? "set by Techjays" : RATE_FROM[row.rateFrom]}
      </span>
    </span>
  );
}

const RATE_FROM: Record<OutputRow["rateFrom"], string> = {
  default: "US average",
  people: "employee locations",
  set: "set by the AE",
};

/** " (employee locations)" after a row's rate, unless it is the plain US default. */

/**
 * The overview: each project with the team, the share of its time on the task, and what that time costs today.
 * AI cuts, hours saved and people are in the Calculation view.
 */
export function ReturnOverview({ r, staffTone, onOpen }: { r: CalcResult; staffTone: StaffTone; onOpen: () => void }) {
  const opening = useRef(false);
  const e = useEdits();
  const costOf = (row: OutputRow) => costToday(row, r);
  const rows = r.rows.filter((x) => x.inPitch && x.kind === "hours").sort((a, b) => costOf(b) - costOf(a));
  const total = rows.reduce((a, x) => a + costOf(x), 0);
  const max = Math.max(1, ...rows.map(costOf));
  const counted = rows.filter((x) => x.basis !== "missing").length;
  const grid =
    "grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-x-3 gap-y-2 sm:grid-cols-[minmax(0,1fr)_104px_104px_104px_minmax(120px,168px)] sm:gap-x-4";
  return (
    <section data-tour="spend" className="overflow-hidden rounded-card border border-line bg-card">
      <div
        className={cn(
          grid,
          "hidden border-b border-line px-5 py-2.5 font-mono text-[10.5px] font-medium uppercase tracking-[0.14em] text-ink-muted sm:grid",
        )}
      >
        <span>Project</span>
        <span className="text-center">Staff in team</span>
        <span className="text-right">Cost per hour</span>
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
            <li key={row.id} className={cn(grid, "px-5 py-3 transition-colors even:bg-tile/45 hover:bg-bg/60")}>
              <div className="col-span-3 flex min-w-0 items-center gap-3 sm:col-span-1">
                <span className="w-9 shrink-0 rounded bg-tile px-1.5 py-0.5 text-center text-[10px] font-bold text-ink-muted">
                  {row.id}
                </span>
                <div className="min-w-0">
                  <p className="truncate font-semibold leading-tight text-ink">{areaName(row.id)}</p>
                  <p className="mt-0.5 truncate text-[11px] leading-tight text-ink-muted">
                    {missing
                      ? row.staffKnown
                        ? `No ${DEPT_NOUN[row.dept] ?? "staff"} found: enter a number to include it`
                        : `No ${DEPT_NOUN[row.dept] ?? "staff"} count yet: enter one to include it`
                      : `${DEPT_NOUN[row.dept]?.replace(/^./, (c) => c.toUpperCase())} · ${row.basis === "discovery" ? "estimates × minutes from the call" : SHARE_NOUN[row.id]}`}
                    {/* Phones have no rate column: the rate rides along here instead. */}
                    {!missing && <span className="sm:hidden"> · ${row.rate.toFixed(2)}/h</span>}
                  </p>
                </div>
              </div>
              <div className="flex justify-start sm:justify-center">
                {row.basis === "discovery" ? (
                  <Chip
                    v={fmt.int(row.estimates)}
                    label="estimates a year"
                    tone="ae"
                    edit={e.input("estimates_per_year", row.estimates)}
                    className="w-[88px]"
                    compact
                  />
                ) : (
                  staff
                )}
              </div>
              {/* The cost per hour this area's cost uses, and where it comes from. */}
              <div className="hidden text-right tnum sm:block">
                {missing ? <span className="text-ink-muted">–</span> : <RateChip row={row} className="w-[88px]" />}
              </div>
              <div className="flex justify-start sm:justify-center">
                {missing ? (
                  <span className="text-ink-muted">–</span>
                ) : row.basis === "discovery" ? (
                  <Chip
                    v={`${fmt.int(row.minutes)} min`}
                    label="per estimate"
                    tone="ae"
                    edit={e.input("minutes_per_estimate", row.minutes)}
                    className="w-[88px]"
                    compact
                  />
                ) : (
                  <Chip
                    v={pct(row.share)}
                    label={SHARE_NOUN[row.id]}
                    tone={e.tone(share)}
                    edit={e.setting(share, row.share, "pct")}
                    className="w-[88px]"
                    compact
                  />
                )}
              </div>
              <div className="text-right">
                {missing ? (
                  <span className="text-ink-muted">–</span>
                ) : (
                  <>
                    <p className="font-heading text-base font-bold tnum text-ink">
                      <Flash value={k(cost)} className="-mx-1 px-1">
                        {k(cost)}
                      </Flash>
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
          <p className="font-heading font-bold text-ink">Staff time on these tasks today</p>
          <p className="text-xs text-ink-muted">
            {counted} of {rows.length} areas with staff · hours on the task ×{" "}
            {r.mixedRates ? "each team's rate" : `$${r.costPerHour.toFixed(2)} an hour`}
          </p>
        </div>
        <p className="ml-auto font-heading text-2xl font-bold tnum text-accent-ink">
          <Pulse value={total}>
            <CountUp value={total} format={(v) => (v == null ? "–" : k(v))} />
          </Pulse>
          <span className="ml-1 text-xs font-semibold text-ink-muted">a year</span>
        </p>
        <Button
          onClick={(e) => {
            // Light runs round the button, then the Calculation view opens (and its figures cascade in).
            if (opening.current) return;
            opening.current = true;
            const click = e.detail ? { x: e.clientX, y: e.clientY } : undefined;
            void playLiquidLight(e.currentTarget, click).then(() => {
              opening.current = false;
              onOpen();
            });
          }}
          className="group w-full sm:w-auto"
        >
          Calculate
          <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
        </Button>
      </div>
    </section>
  );
}

/** How the cost savings are worked out, area by area. Used by the Calculation view and the CXO appendix. */
export function CalcSteps({ r, staffTone, scenario }: { r: CalcResult; staffTone: StaffTone; scenario: string }) {
  if (!r.rows.some((x) => x.inPitch && x.kind === "hours")) return null;
  return <HoursTable r={r} staffTone={staffTone} scenario={scenario} />;
}

export function CostPerEmployeeStep({ r, n }: { r: CalcResult; n?: number }) {
  const e = useEdits();
  const bls = r.rateFrom !== "people" && Math.abs(r.costPerHour - DEFAULT_SETTINGS.cost_per_hour) < 0.005;
  return (
    <Step n={n} title="How cost per employee is calculated">
      <Chain>
        <Chip
          v={`$${r.costPerHour.toFixed(2)}`}
          label="employer cost per hour"
          tone={e.tone("cost_per_hour")}
          edit={e.setting("cost_per_hour", r.costPerHour, "usd")}
        />
        <Op>×</Op>
        <Chip
          v={fmt.int(r.hoursYear)}
          label="hours a year (40 × 52)"
          tone={e.tone("work_hours_year")}
          edit={e.setting("work_hours_year", r.hoursYear, "num")}
        />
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
          Source: US Bureau of Labor Statistics, June 2026. Average for all US private-sector workers, salary plus
          benefits (health insurance, paid leave, retirement). It is a government fact, so the AE never needs the
          prospect&apos;s salaries. It is on the safe side: full-time workers alone cost $54.00 an hour, about $112k a
          year.
        </p>
      ) : (
        <p className="text-xs text-ink-muted">
          Cost per hour for this company: {rateLabel(r.costPerHour, r.rateFrom)}.
        </p>
      )}
      {r.mixedRates && (
        <p className="text-xs text-ink-muted">
          Teams in another region:{" "}
          {teamRates(r)
            .map((t) => t.text)
            .join(" · ")}
          .
        </p>
      )}
    </Step>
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
        {warn ? (
          <AlertTriangle className="h-4 w-4 shrink-0 text-orange-500" />
        ) : (
          <ShieldCheck className="h-4 w-4 shrink-0 text-ink-muted" />
        )}
        <span className="font-semibold text-ink">{warn ? "Check before sharing" : "Credibility caps applied"}</span>
        <span className="text-ink-muted">
          {count} {count === 1 ? "note" : "notes"} for the AE only · not shown to the CXO
        </span>
        <span className="ml-auto text-ink-muted transition group-open:rotate-90">›</span>
      </summary>
      <ul className="space-y-1 px-9 text-xs leading-relaxed">
        {r.flags.map((f) => (
          <li key={f} className="text-ink">
            {f}
          </li>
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
