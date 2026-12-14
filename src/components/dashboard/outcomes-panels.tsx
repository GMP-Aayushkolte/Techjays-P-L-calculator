"use client";
import { SourceBadge } from "@/components/source-badge";
import { Tip } from "@/components/ui/tooltip";
import { cn, fmt } from "@/lib/utils";
import { DEPARTMENTS } from "@/lib/fields";
import {
  DEFAULT_SETTINGS,
  type CalcResult,
  type SettingKey,
} from "@/lib/calculator";
import type { SettingRow } from "@/lib/session-data";
import type { SessionApi } from "./use-session";

export const SETTING_LABEL: Record<string, string> = {
  cost_per_hour: "Cost per hour worked",
  productive_hours: "Productive hours per person-year",
  cost_per_hire: "Cost per hire",
  cut_estimating: "Estimating time cut",
  cut_win_rate: "Win-rate lift",
  cut_reporting: "Reporting time cut",
  cut_documents: "Document prep time cut",
  cut_default: "Time cut, other tasks",
  bookings_per_rep: "Bookings per sales rep",
  bid_share: "Share of bookings won through bids",
  gross_margin: "Gross margin",
  running_cost_pct: "Running cost, % of price a year",
  discount_rate: "Discount rate (NPV)",
  share_estimating: "Estimators' time on estimates",
  share_proposals: "Sales time on proposals and documents",
  share_coordination: "Admin time on project coordination",
  share_invoicing: "Finance time on invoicing and AP / AR",
  share_reporting: "Finance time on reporting",
  share_service_inbox: "Customer service time on the inbox",
  share_hr_admin: "HR time on onboarding and admin",
  share_dispatch: "Operations time on dispatch and scheduling",
  share_site_rollup: "Operations time on multi-site roll-ups",
  scenario_low: "Low scenario multiplier",
  scenario_high: "High scenario multiplier",
};

export function formatSetting(
  key: string,
  value: number,
  unit?: string | null,
) {
  if (
    unit === "USD" ||
    key === "cost_per_hour" ||
    key === "cost_per_hire" ||
    key === "bookings_per_rep"
  ) {
    return key === "cost_per_hour" ? `$${value.toFixed(2)}` : fmt.usd(value);
  }
  if (unit === "h/yr" || key === "productive_hours")
    return `${fmt.int(value)} h`;
  if (key.startsWith("scenario_")) return `× ${value}`;
  return fmt.pct(value * 100, (value * 100) % 1 === 0 ? 0 : 1);
}

// ---------- Headline + KPIs ---------------------------------------------------

/** No savings and no upside: the only numbers left would be the price, shown as a loss. */
const nothingToCount = (r: CalcResult) =>
  r.totals.hardPerYear === 0 && r.totals.upsidePerYear === 0;

export function HeadlineCard({ api }: { api: SessionApi }) {
  const r = api.result;
  const n = api.meta.areas.length;
  const negative = r.netValue3y < 0;
  const empty = nothingToCount(r);
  return (
    <section className="rounded-card border-2 border-accent bg-tj-navy p-5 text-white md:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-accent">
          3-year net value · hard savings
        </p>
        <p className="text-xs text-white/70">
          {api.meta.projectName || "Unnamed project"} · {n}{" "}
          {n === 1 ? "area" : "areas"} ·{" "}
          <span className="capitalize">{api.meta.scenario}</span> scenario
        </p>
      </div>
      {empty ? (
        <>
          <p className="mt-2 font-heading text-5xl font-extrabold text-white/40 md:text-6xl">
            –
          </p>
          <p className="mt-3 text-sm text-white/75">
            {n === 0
              ? "Tick at least one area under “What the project covers” to see savings."
              : "No savings yet: the ticked areas need staff numbers and headcount growth. Fill them in on the left."}
          </p>
        </>
      ) : (
        <p
          className={cn(
            "mt-2 font-heading text-5xl font-extrabold tnum md:text-6xl",
            negative ? "text-bad" : "text-accent",
          )}
        >
          {fmt.usd(r.netValue3y)}
        </p>
      )}
      {!empty && (
        <div className="mt-4 grid gap-2 text-sm sm:grid-cols-2">
          <p className="text-white/70">
            With revenue upside{" "}
            <strong
              className={cn(
                "tnum",
                r.netValue3yWithUpside >= 0 ? "text-white" : "text-bad",
              )}
            >
              {fmt.usd(r.netValue3yWithUpside)}
            </strong>
          </p>
          <p className="text-white/70">
            Capacity freed, not counted{" "}
            <Tip content="People-time freed beyond the hires the company would have made. Real capacity, but not counted as savings.">
              <strong className="text-white tnum">
                {fmt.one(r.capacityNotCounted.people)} FTE ·{" "}
                {fmt.usd(r.capacityNotCounted.value)}/yr
              </strong>
            </Tip>
          </p>
        </div>
      )}
    </section>
  );
}

export function KpiRow({ r }: { r: CalcResult }) {
  const empty = nothingToCount(r);
  const items = empty
    ? ["3-year ROI", "Payback", "Year-1 EBITDA impact", "NPV"].map((label) => ({
        label,
        value: "–",
        bad: false,
      }))
    : [
        {
          label: "3-year ROI",
          value: r.roi3y == null ? "–" : fmt.pct(r.roi3y * 100, 0),
          bad: (r.roi3y ?? 0) < 0,
        },
        {
          label: "Payback",
          value:
            r.paybackMonths == null
              ? "Not within 10 yrs"
              : `${r.paybackMonths} months`,
          bad: r.paybackMonths == null,
        },
        {
          label: "Year-1 EBITDA impact",
          value: fmt.usdShort(r.ebitdaYear1),
          bad: r.ebitdaYear1 < 0,
        },
        { label: "NPV", value: fmt.usdShort(r.npv), bad: r.npv < 0 },
      ];
  return (
    <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
      {items.map((k) => (
        <div key={k.label} className="tile">
          <p
            className={cn(
              "font-heading text-2xl font-extrabold tnum md:text-3xl",
              k.bad ? "text-bad" : "text-ink",
            )}
          >
            {k.value}
          </p>
          <p className="mt-1 text-sm text-ink-muted">{k.label}</p>
        </div>
      ))}
    </div>
  );
}

// ---------- 3-year P&L ------------------------------------------------------

export function PnlTable({ r }: { r: CalcResult }) {
  const money = (v: number, tone?: "dir" | "up") => (
    <span
      className={cn(
        tone === "dir" && (v < 0 ? "text-bad" : v > 0 ? "text-good" : ""),
        tone === "up" && v > 0 && "text-good",
      )}
    >
      {v === 0 ? "–" : fmt.usd(v)}
    </span>
  );
  const rows: {
    label: string;
    get: (y: CalcResult["pnl"][number]) => React.ReactNode;
    strong?: boolean;
    sep?: boolean;
  }[] = [
    { label: "Hard savings", get: (y) => money(y.hardSavings) },
    { label: "TechJays price", get: (y) => money(-y.price) },
    { label: "Running cost", get: (y) => money(-y.runningCost) },
    {
      label: "Net cash flow",
      get: (y) => money(y.netCashFlow, "dir"),
      strong: true,
      sep: true,
    },
    { label: "Cumulative", get: (y) => money(y.cumulative, "dir") },
    {
      label: "Revenue upside",
      get: (y) => money(y.revenueUpside, "up"),
      sep: true,
    },
    {
      label: "Net with upside",
      get: (y) => money(y.netWithUpside, "dir"),
      strong: true,
    },
  ];
  return (
    <section className="card p-0 md:p-0">
      <div className="flex items-end justify-between gap-4 p-5 pb-3 md:p-6 md:pb-3">
        <div>
          <p className="section-label">3-year P&amp;L</p>
          <p className="mt-1 text-xs text-ink-muted">
            Year 1 counts 62.5% of a full year: 3 months build, 3 at half speed,
            6 at full.
          </p>
        </div>
        <CumulativeChart r={r} />
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[520px] text-sm">
          <thead className="sticky top-0 bg-card">
            <tr className="border-y border-line text-xs text-ink-muted">
              <th className="px-5 py-2 text-left font-medium md:px-6" />
              {r.pnl.map((y) => (
                <th
                  key={y.year}
                  className="num px-4 py-2 font-medium last:pr-5 md:last:pr-6"
                >
                  Year {y.year}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr
                key={row.label}
                className={cn(
                  "border-b border-line last:border-0",
                  row.sep && "border-t border-t-line",
                )}
              >
                <td
                  className={cn(
                    "px-5 py-2 md:px-6",
                    row.strong ? "font-semibold text-ink" : "text-ink",
                  )}
                >
                  {row.label}
                </td>
                {r.pnl.map((y) => (
                  <td
                    key={y.year}
                    className={cn(
                      "num px-4 py-2 last:pr-5 md:last:pr-6",
                      row.strong && "font-semibold",
                    )}
                  >
                    {row.get(y)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

/** Cumulative cash position by year: black bars, red below zero. */
function CumulativeChart({ r }: { r: CalcResult }) {
  const vals = r.pnl.map((y) => y.cumulative);
  const max = Math.max(...vals.map(Math.abs), 1);
  const w = 132,
    h = 48,
    bw = 22,
    gap = (w - bw * 4) / 3;
  const zero = h / 2;
  return (
    <svg
      width={w}
      height={h}
      viewBox={`0 0 ${w} ${h}`}
      aria-label="Cumulative cash flow by year"
      className="shrink-0"
    >
      <line x1={0} x2={w} y1={zero} y2={zero} stroke="rgb(var(--line))" />
      {vals.map((v, i) => {
        const bh = (Math.abs(v) / max) * (h / 2 - 2);
        return (
          <rect
            key={i}
            x={i * (bw + gap)}
            y={v >= 0 ? zero - bh : zero}
            width={bw}
            height={Math.max(bh, 1)}
            rx={2}
            fill={v >= 0 ? "rgb(var(--ink))" : "rgb(var(--bad))"}
          >
            <title>{`Year ${i}: ${fmt.usd(v)}`}</title>
          </rect>
        );
      })}
    </svg>
  );
}

// ---------- Outputs B1–B10 ----------------------------------------------------

export function OutputsTable({ r }: { r: CalcResult }) {
  const deptLabel = Object.fromEntries(
    DEPARTMENTS.map((d) => [d.key, d.label]),
  );
  return (
    <section className="card p-0 md:p-0">
      <div className="p-5 pb-3 md:p-6 md:pb-3">
        <p className="section-label">Outputs</p>
        <p className="mt-1 text-xs text-ink-muted">
          Rows in the chosen areas count toward the results and are marked in
          green.
        </p>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[760px] text-sm">
          <thead className="sticky top-0 bg-card">
            <tr className="border-y border-line text-xs text-ink-muted">
              <th className="px-5 py-2 text-left font-medium md:px-6">
                Output
              </th>
              <th className="num px-3 py-2 font-medium">Hours freed</th>
              <th className="num px-3 py-2 font-medium">People freed</th>
              <th className="num px-3 py-2 font-medium">Hires planned</th>
              <th className="num px-3 py-2 font-medium">Hires avoided</th>
              <th className="num px-3 py-2 font-medium">Hard $/yr</th>
              <th className="num px-3 py-2 pr-5 font-medium md:pr-6">
                Upside $/yr
              </th>
            </tr>
          </thead>
          <tbody>
            {r.rows.map((row) => (
              <tr
                key={row.id}
                className={cn(
                  "border-b border-line border-l-[3px]",
                  row.inPitch
                    ? "border-l-accent"
                    : "border-l-transparent text-ink-muted",
                )}
              >
                <td className="px-5 py-2 md:px-6">
                  <div className="flex items-center gap-2">
                    <span
                      className={cn(
                        "w-7 text-xs font-semibold tnum",
                        row.inPitch ? "text-accent-ink" : "text-ink-muted",
                      )}
                    >
                      {row.id}
                    </span>
                    <span className={row.inPitch ? "text-ink" : ""}>
                      {row.name}
                    </span>
                    {row.basis === "assumption" && (
                      <SourceBadge kind="assumption" className="scale-90" />
                    )}
                    {row.basis === "missing" && (
                      <SourceBadge kind="default" className="scale-90" />
                    )}
                  </div>
                  <p className="ml-9 text-[11px] text-ink-muted">
                    {deptLabel[row.dept]}
                  </p>
                </td>
                <td className="num px-3 py-2">{fmt.int(row.hoursFreed)}</td>
                <td className="num px-3 py-2">{fmt.one(row.peopleFreed)}</td>
                <td className="num px-3 py-2">{fmt.one(row.hiresPlanned)}</td>
                <td className="num px-3 py-2">
                  {row.inPitch ? fmt.one(row.hiresAvoided) : "–"}
                </td>
                <td className="num px-3 py-2">
                  {row.inPitch && row.hardPerYear
                    ? fmt.usd(row.hardPerYear)
                    : "–"}
                </td>
                <td
                  className={cn(
                    "num px-3 py-2 pr-5 md:pr-6",
                    row.inPitch && row.upsidePerYear > 0 && "text-good",
                  )}
                >
                  {row.inPitch && row.upsidePerYear
                    ? fmt.usd(row.upsidePerYear)
                    : "–"}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="font-semibold text-ink">
              <td className="px-5 py-3 md:px-6">Project areas</td>
              <td className="num px-3 py-3">{fmt.int(r.totals.hoursFreed)}</td>
              <td className="num px-3 py-3">{fmt.one(r.totals.peopleFreed)}</td>
              <td className="num px-3 py-3">
                {fmt.one(r.totals.hiresPlanned)}
              </td>
              <td className="num px-3 py-3">
                {fmt.one(r.totals.hiresAvoided)}
              </td>
              <td className="num px-3 py-3">{fmt.usd(r.totals.hardPerYear)}</td>
              <td className="num px-3 py-3 pr-5 text-good md:pr-6">
                {fmt.usd(r.totals.upsidePerYear)}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </section>
  );
}

// ---------- Assumptions in play ---------------------------------------------

/** Every constant the current result leans on, so a guess is never presented as fact. */
export function AssumptionsUsed({
  r,
  settings,
}: {
  r: CalcResult;
  settings: SettingRow[];
}) {
  const byKey = Object.fromEntries(settings.map((s) => [s.key, s]));
  const list = r.usedAssumptions
    .map((k) => ({ key: k, row: byKey[k] as SettingRow | undefined }))
    // Keys missing from calculator_settings use built-in defaults: always assumptions.
    .filter(({ row }) => !row || row.is_assumption);
  if (!list.length) return null;
  return (
    <section className="rounded-card border border-dashed border-assumption/60 bg-card p-5">
      <div className="flex items-center gap-2">
        <SourceBadge kind="assumption" />
        <p className="section-label">Assumptions in this result</p>
      </div>
      <ul className="mt-3 grid gap-x-6 gap-y-1.5 text-sm sm:grid-cols-2">
        {list.map(({ key, row }) => (
          <li key={key} className="flex justify-between gap-3">
            <Tip
              content={
                row?.source_note ??
                "Built-in default: add it to calculator_settings to edit it"
              }
            >
              <span className="text-ink-muted underline decoration-dotted decoration-assumption underline-offset-4">
                {SETTING_LABEL[key] ?? key}
              </span>
            </Tip>
            <span className="text-assumption tnum">
              {formatSetting(key, row?.value ?? defaultFor(key), row?.unit)}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

const defaultFor = (key: string) => DEFAULT_SETTINGS[key as SettingKey];
