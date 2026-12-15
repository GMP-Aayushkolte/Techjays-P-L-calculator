import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { ALL_AREAS, DEFAULT_SETTINGS, USE_CASES, calculateRange, type CalcResult, type Inputs, type Settings } from "@/lib/calculator";
import {
  CalcSteps,
  CostPerEmployeeStep,
  Footnotes,
  Legend,
} from "@/components/dashboard/outcomes-panels";
import { inputTone, staffSummary, type Tone } from "@/components/dashboard/tones";
import { PoweredByDrg, TechJaysLogo } from "@/components/brand/logos";
import { PrintButton } from "@/components/cxo/print-button";
import { NetChart } from "@/components/cxo/net-chart";
import { cn, fmt } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Business case · TechJays ValueSight", robots: { index: false, follow: false } };

type Meta = {
  price_usd: number | null;
  overrides?: Record<string, number>;
  company: { name: string; domain: string | null };
  fields?: { field: string; value: number | null; origin: string | null }[];
};

// ---------- Formatting ---------------------------------------------------------

/** $2.35B, $641M, $27.9M, $239k: never more than three significant figures. */
const money = (v: number) => fmt.usdShort(v).replace("K", "k");
/** 11.1 million, 52,300, 940: rounded to what anyone would say out loud. */
const roundHours = (v: number) =>
  v >= 1e6 ? `${(v / 1e6).toFixed(1)} million` : v >= 1e4 ? intl(Math.round(v / 100) * 100) : intl(v);
const times = (v: number | null) => (v == null ? "–" : v >= 100 ? `${Math.round(v).toLocaleString("en-US")}×` : `${v.toFixed(1)}×`);
/** Above the ROI flag a multiple reads as a mistake to a CFO, so the page says "over 20×" instead. */
const roi = (r: CalcResult, cap: number) => (r.roiYear1 != null && r.roiYear1 > cap ? `${cap}×+` : times(r.roiYear1));
const payback = (r: CalcResult) => (r.paybackMonths == null ? "–" : `${r.paybackMonths.toFixed(1)} months`);
const intl = (v: number) => Math.round(v).toLocaleString("en-US");
/** Payback put the way a CFO would say it: months after go-live, not a total that hides the build months. */
/** "$2.40", "$117", "$2,676": cents only while they still matter. */
const dollars = (v: number | null) => (v == null ? "–" : v >= 100 ? `$${intl(v)}` : `$${v.toFixed(2)}`);
const paybackNote = (r: CalcResult) => {
  if (r.paybackMonths == null) return "Does not pay back on these numbers";
  const after = r.paybackMonths - r.monthsToLive;
  if (after <= 1) return "Fully paid back within the first month live";
  return `Fully paid back ${after.toFixed(1)} months after go-live (month ${Math.ceil(r.paybackMonths)})`;
};
const nameOf = (id: string) => USE_CASES.find((u) => u.id === id)?.name ?? id;

/** What each area means to a CXO, in one line. */
const OUTCOME: Record<string, string> = {
  B1: "Quotes out the door faster, with fewer estimator hours",
  B2: "More bids won from the same pipeline",
  B3: "Proposals and documents drafted in minutes, not hours",
  B4: "Less chasing across projects and teams",
  B5: "Invoices, payables and receivables handled automatically",
  B6: "Management reports that build themselves",
  B7: "Customer emails answered and routed automatically",
  B8: "New-hire paperwork and HR admin handled automatically",
  B9: "Crews dispatched and scheduled with less back-and-forth",
  B10: "One view across every site, without manual roll-ups",
};

// CXO view of a saved business case: the answer first, the maths in the appendix.
export default async function SharePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const supabase = createAdminClient();
  const { data } = await supabase
    .from("calculator_results")
    .select("id, session_id, inputs, settings, outputs, computed_at")
    .eq("id", id)
    .maybeSingle();
  if (!data) notFound();

  const meta = data.inputs as Meta;
  const saved = data.outputs as { version?: number };
  const company = meta.company.name;
  const date = new Date(data.computed_at).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });

  if (saved.version !== 2 || !meta.fields) {
    return (
      <Shell company={company} date={date}>
        <section className="card text-sm text-ink">
          This business case was saved with an earlier version of the calculator.{" "}
          <Link href={`/sessions/${data.session_id}`} className="font-semibold text-accent-ink hover:underline">
            Open the calculator
          </Link>{" "}
          and click CXO summary again.
        </section>
      </Shell>
    );
  }

  // Recompute from the saved inputs, so the range and caps use the same numbers as the expected case.
  const values: Inputs = Object.fromEntries(meta.fields.map((f) => [f.field, f.value]));
  const settings: Settings = { ...DEFAULT_SETTINGS, ...(data.settings as Partial<Settings>), ...(meta.overrides ?? {}) };
  const range = calculateRange({ inputs: values, settings, areas: ALL_AREAS, price: meta.price_usd ?? 0 });
  const r = range.expected;
  const roiTooHigh = r.roiYear1 != null && r.roiYear1 > settings.roi_flag;
  const staffTone: Record<string, Tone> = Object.fromEntries(
    meta.fields.filter((f) => f.field.startsWith("dept_")).map((f) => [f.field, inputTone(f.origin, f.value)]),
  );

  const counted = r.rows.filter((x) => x.inPitch && x.counted > 0).sort((a, b) => b.counted - a.counted);
  const maxCounted = counted[0]?.counted ?? 1;
  const hoursRows = counted.filter((x) => x.kind === "hours");
  const hoursBack = hoursRows.reduce((a, x) => a + x.hoursSaved * x.capFactor, 0);
  const people = hoursRows.reduce((a, x) => a + x.people * x.capFactor, 0);
  // Start with the two biggest cost-saving areas: hard savings are the easiest first win to prove.
  const firstTwo = (hoursRows.length >= 2 ? hoursRows : counted).slice(0, 2);
  const safetyPct = Math.round(r.safety * 100);
  const empty = r.annualValue <= 0;

  if (empty) {
    return (
      <Shell company={company} date={date}>
        <section className="card text-sm text-ink">
          This business case has no value yet: the staff numbers were missing when it was saved.{" "}
          <Link href={`/sessions/${data.session_id}`} className="font-semibold text-accent-ink hover:underline">
            Open the calculator
          </Link>{" "}
          to fill them in.
        </section>
      </Shell>
    );
  }

  return (
    <Shell company={company} date={date}>
      {/* The answer first: one number, the three-year view, then the facts behind it */}
      <section className="avoid-break">
        <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-ink-muted">
          Business case <span className="mx-1.5 text-line">|</span> Prepared for {company}
        </p>
        <h1 className="mt-3 max-w-4xl font-heading text-4xl font-black leading-[1.05] tracking-tight text-ink md:text-[3.25rem]">
          {money(r.year1Profit)} net gain in year one.
          <span className="mt-1 block text-ink-muted/70">{money(r.threeYearNet)} over three years.</span>
        </h1>
        <p className="mt-5 max-w-3xl text-base leading-relaxed text-ink-muted md:text-[17px]">
          {hoursBack > 0 ? (
            <>
              TechJays AI takes repetitive work off {company}&apos;s teams
              {r.profitNewRevenue > 0 ? " and helps them win more of the work they already compete for" : ""}. Every cost is counted: the
              build, {company}&apos;s own team time, and running costs.
            </>
          ) : (
            <>
              TechJays AI helps {company} win more of the work it already competes for. Every cost is counted: the build, {company}&apos;s own
              team time, and running costs.
            </>
          )}
        </p>
        <dl className={cn("mt-6 grid gap-px overflow-hidden rounded-card border border-line bg-line", hoursBack > 0 ? "sm:grid-cols-3 print:grid-cols-3" : "sm:grid-cols-2 print:grid-cols-2")}>
          {hoursBack > 0 && (
            <HeroFact
              label="Time given back"
              value={`${roundHours(hoursBack)} hours a year`}
              note={people >= 1 ? `The work of about ${intl(people >= 100 ? Math.round(people / 10) * 10 : people)} full-time people` : "Across the areas in scope"}
            />
          )}
          <HeroFact label="Time to value" value={`Live in ${r.monthsToLive} months`} note={paybackNote(r)} />
          <HeroFact
            label="Range, net gain year one"
            value={`${money(range.conservative.year1Profit)} – ${money(range.upside.year1Profit)}`}
            note="Conservative to upside case, same company facts"
          />
        </dl>
      </section>

      {/* Four headline numbers */}
      <section className="avoid-break grid gap-3 sm:grid-cols-2 lg:grid-cols-4 print:grid-cols-4">
        <Kpi hot value={money(r.year1Profit)} label="Net gain, year 1" sub={`${money(r.year1Value)} of value − ${money(r.year1Cost)} all-in cost`} />
        {roiTooHigh ? (
          <Kpi value={money(r.year1Cost)} label="All-in cost, year 1" sub={`Build, ${company}'s team time and ${12 - r.monthsToLive} months of running cost`} />
        ) : (
          <Kpi value={roi(r, settings.roi_flag)} label="Return on investment, year 1" sub={`Every $1 spent in year 1 returns ${dollars(r.roiYear1)} on top`} />
        )}
        <Kpi value={payback(r)} label="Payback, from signing" sub={`${r.monthsToLive} months to go live, then ${money(r.monthlyValue - r.runningCostYear / 12)} a month after running costs`} />
        <Kpi value={money(r.threeYearNet)} label="Net gain over 3 years" sub={`${money(r.threeYearValue)} of value − ${money(r.threeYearCost)} of cost${roiTooHigh ? "" : ` · ${times(r.roi3y)} ROI`}`} />
      </section>

      {/* Range */}
      <section className="avoid-break card">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-heading text-xl font-extrabold text-ink">
            {range.conservative.year1Profit > 0
              ? "Even in the conservative case, it pays back in year 1"
              : "The range: from conservative to upside"}
          </h2>
          <p className="text-sm text-ink-muted">Three cases, from the same company numbers</p>
        </div>
        <div className="mt-4 grid gap-3 md:grid-cols-3 print:grid-cols-3">
          <Case
            cap={settings.roi_flag}
            name="Conservative"
            r={range.conservative}
            note={`AI saves ${Math.round(settings.scenario_low * 100)}% of what TechJays has delivered before. Cost savings only: no extra revenue counted.`}
          />
          <Case cap={settings.roi_flag} name="Expected" r={r} main note="TechJays' published results, after the safety margin. This is the case above." />
          <Case
            cap={settings.roi_flag}
            name="Upside"
            r={range.upside}
            note={`AI saves ${Math.round(settings.scenario_high * 100)}% of TechJays' published results, as the best customers see.`}
          />
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] print:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
        {/* Three years */}
        <section className="avoid-break card">
          <h2 className="font-heading text-xl font-extrabold text-ink">Three years at a glance</h2>
          <p className="mt-1 text-sm text-ink-muted">Running total: every cost paid, every month of value counted</p>
          <div className="mt-3">
            <NetChart
              oneTimeCost={r.oneTimeCost}
              monthlyNet={r.monthlyValue - r.runningCostYear / 12}
              monthsToLive={r.monthsToLive}
              paybackMonths={r.paybackMonths}
            />
          </div>
          <table className="mt-3 w-full text-sm tnum">
            <thead>
              <tr className="border-b border-line text-left text-xs text-ink-muted">
                <th className="py-1.5 font-medium" />
                {r.years.map((y) => (
                  <th key={y.year} className="py-1.5 text-right font-medium">Year {y.year}</th>
                ))}
                <th className="py-1.5 text-right font-semibold text-ink">Total</th>
              </tr>
            </thead>
            <tbody>
              <tr className="border-b border-line">
                <td className="py-1.5 text-ink-muted">Value</td>
                {r.years.map((y) => <td key={y.year} className="py-1.5 text-right text-ink">{money(y.value)}</td>)}
                <td className="py-1.5 text-right font-semibold text-ink">{money(r.threeYearValue)}</td>
              </tr>
              <tr className="border-b border-line">
                <td className="py-1.5 text-ink-muted">Cost</td>
                {r.years.map((y) => <td key={y.year} className="py-1.5 text-right text-ink">−{money(y.cost)}</td>)}
                <td className="py-1.5 text-right font-semibold text-ink">−{money(r.threeYearCost)}</td>
              </tr>
              <tr>
                <td className="py-1.5 font-semibold text-ink">Net gain</td>
                {r.years.map((y) => <td key={y.year} className="py-1.5 text-right font-semibold text-ink">{money(y.net)}</td>)}
                <td className="py-1.5 text-right font-heading font-black text-ink">{money(r.threeYearNet)}</td>
              </tr>
            </tbody>
          </table>
          <p className="mt-2 text-xs text-ink-muted">Years 2 and 3 assume no growth and no price rises: the same value and running cost as a full year 1.</p>
        </section>

        {/* Full cost */}
        <section className="avoid-break card">
          <h2 className="font-heading text-xl font-extrabold text-ink">What it costs, all in</h2>
          <p className="mt-1 text-sm text-ink-muted">Every cost counted in the numbers above</p>
          <dl className="mt-4 divide-y divide-line text-sm">
            <CostRow label="TechJays build" note="One-time, at the start" value={money(r.price)} />
            <CostRow
              label="Your team's time"
              note={`${intl(r.internalHours)} hours to set it up, at $${r.costPerHour.toFixed(2)} an hour`}
              value={money(r.internalCost)}
            />
            <CostRow
              label="Running cost"
              note={`Licence, support and hosting, from go-live (${Math.round((r.price > 0 ? r.runningCostYear / r.price : 0) * 100)}% of the build a year)`}
              value={`${money(r.runningCostYear)} / yr`}
            />
            <CostRow label="Total, year 1" note={`Build + team time + ${12 - r.monthsToLive} months of running cost`} value={money(r.year1Cost)} strong />
            <CostRow label="Total, 3 years" note="Year 1 + two full years of running cost" value={money(r.threeYearCost)} strong />
          </dl>
          <p className={cn("mt-3 text-xs text-ink-muted", roiTooHigh && "hidden")}>
            Value per dollar over 3 years: every $1 of total cost returns {dollars(r.threeYearCost > 0 ? r.threeYearValue / r.threeYearCost : 0)} of value.
          </p>
        </section>
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] print:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
        {/* Where the value comes from */}
        <section className="card">
          <h2 className="font-heading text-xl font-extrabold text-ink">Where the value comes from</h2>
          <p className="mt-1 text-sm text-ink-muted">Value a year once live, largest first</p>
          <ul className="mt-4 space-y-3.5">
            {counted.map((x) => (
              <li key={x.id}>
                <div className="flex items-baseline justify-between gap-3">
                  <span className="text-sm font-semibold text-ink">{nameOf(x.id)}</span>
                  <span className="font-heading text-base font-extrabold tnum text-ink">{money(x.counted)}</span>
                </div>
                <div className="mt-1 h-2.5 overflow-hidden rounded-full bg-tile">
                  <div
                    className={cn("h-full rounded-full", x.kind === "revenue" ? "bg-violet-500" : "bg-accent")}
                    style={{ width: `${Math.max(2, (x.counted / maxCounted) * 100)}%` }}
                  />
                </div>
                <p className="mt-1 text-xs text-ink-muted">
                  {OUTCOME[x.id]}
                  {x.kind === "hours" ? ` · ${intl(x.hoursSaved * x.capFactor)} hours a year` : " · profit on new revenue only"}
                </p>
              </li>
            ))}
          </ul>
          <p className="mt-4 flex flex-wrap gap-4 text-xs text-ink-muted">
            <span className="inline-flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-full bg-accent" /> Cost saving: time given back</span>
            {r.profitNewRevenue > 0 && <span className="inline-flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-full bg-violet-500" /> Profit from winning more bids</span>}
          </p>
        </section>

        <div className="space-y-4">
          {/* Why the numbers are conservative */}
          <section className="avoid-break rounded-card bg-tj-navy p-5 text-white dark:bg-tile">
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-accent">Why you can trust these numbers</p>
            <ul className="mt-3 space-y-2.5 text-sm leading-snug text-white/85">
              <li><Tick /> Only {safetyPct}% of the time savings TechJays has delivered elsewhere are counted.</li>
              <li><Tick /> Staff cost uses the US government average (${r.costPerHour.toFixed(2)} an hour with benefits), not your salaries.</li>
              <li><Tick /> No team is assumed to free more than {Math.round(settings.cap_dept_share * 100)}% of its time.</li>
              {r.profitNewRevenue > 0 && (
                <li><Tick /> Extra sales count as profit only ({Math.round(settings.gross_margin * 100)}% margin), never more than the cost savings.</li>
              )}
              <li><Tick /> Year 1 counts no value for the {r.monthsToLive} months it takes to go live.</li>
              <li><Tick /> Every cost is counted: the build, your team&apos;s time and the yearly running cost.</li>
            </ul>
          </section>

          {/* Next steps */}
          <section className="avoid-break card">
            <h2 className="font-heading text-xl font-extrabold text-ink">Recommended next steps</h2>
            <ol className="mt-3 space-y-3 text-sm text-ink">
              <NextStep n={1} title="Confirm the numbers together">
                A 30-minute working session to replace any estimate with {company}&apos;s own figures.
              </NextStep>
              <NextStep n={2} title={`Start with ${firstTwo.map((x) => nameOf(x.id).replace(/^./, (c) => c.toLowerCase())).join(", then ")}`}>
                The two biggest {firstTwo.every((x) => x.kind === "hours") ? "cost savings" : "areas"}: {money(firstTwo.reduce((a, x) => a + x.counted, 0))} of value a year.
              </NextStep>
              <NextStep n={3} title={`Live in ${r.monthsToLive} months`}>
                Value starts in month {r.monthsToLive + 1}; the investment is repaid by month {Math.ceil(r.paybackMonths ?? 12)}.
              </NextStep>
            </ol>
          </section>
        </div>
      </div>

      {/* Appendix */}
      <details className="print-break group card">
        <summary className="cursor-pointer list-none font-heading text-lg font-extrabold text-ink">
          <span className="no-print mr-2 inline-block transition group-open:rotate-90">›</span>
          Appendix: how every number is calculated
        </summary>
        <div className="mt-4 space-y-3">
          <Legend />
          <CalcSteps r={r} staffTone={staffTone} scenario="base" />
          <CostPerEmployeeStep r={r} />
          <Footnotes r={r} company={company} staffLine={staffSummary(values)} />
        </div>
      </details>
    </Shell>
  );
}

// ---------- Pieces ---------------------------------------------------------------

function Shell({ company, date, children }: { company: string; date: string; children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-bg">
      <header className="bg-tj-navy text-white">
        <div className="mx-auto flex max-w-[1200px] flex-wrap items-center gap-4 px-5 py-5 md:px-8">
          <TechJaysLogo className="h-7" />
          <span className="hidden h-8 w-px bg-white/20 sm:block" aria-hidden />
          <span className="text-sm text-white/70">
            Business case for <strong className="text-white">{company}</strong> · {date}
          </span>
          <div className="ml-auto flex items-center gap-4">
            <PoweredByDrg className="hidden md:inline-flex" />
            <PrintButton />
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-[1200px] flex-1 space-y-5 px-5 py-8 md:px-8 md:py-10">{children}</main>
      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-3 px-5 py-5 text-xs text-ink-muted md:px-8">
          <span>Prepared by TechJays for {company} · Confidential · Estimates, not a guarantee of results</span>
          <PoweredByDrg tone="dark" />
        </div>
      </footer>
    </div>
  );
}

function HeroFact({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <div className="bg-card px-5 py-4">
      <dt className="text-[11px] font-bold uppercase tracking-[0.12em] text-ink-muted">{label}</dt>
      <dd className="mt-1.5 font-heading text-lg font-extrabold leading-tight tnum text-ink">{value}</dd>
      <dd className="mt-1 text-xs leading-snug text-ink-muted">{note}</dd>
    </div>
  );
}

function Kpi({ value, label, sub, hot }: { value: string; label: string; sub: string; hot?: boolean }) {
  return (
    <div className={cn("rounded-card p-5", hot ? "bg-rose-500 text-white" : "bg-[#141414] text-white")}>
      <p className="font-heading text-3xl font-black tnum md:text-4xl">{value}</p>
      <p className="mt-1.5 text-sm font-semibold">{label}</p>
      <p className="mt-1 text-xs leading-snug text-white/75">{sub}</p>
    </div>
  );
}

function Case({ name, r, note, main, cap }: { name: string; r: CalcResult; note: string; main?: boolean; cap: number }) {
  return (
    <div className={cn("rounded-card border p-4", main ? "border-2 border-accent bg-accent/[0.06]" : "border-line bg-card")}>
      <p className={cn("text-[11px] font-bold uppercase tracking-[0.14em]", main ? "text-accent-ink" : "text-ink-muted")}>{name}</p>
      <p className="mt-1 font-heading text-3xl font-black tnum text-ink">{money(r.year1Profit)}</p>
      <p className="text-xs text-ink-muted">net gain, year 1</p>
      <div className="mt-3 grid grid-cols-2 gap-2 border-t border-line pt-3 text-sm">
        <div>
          <p className="font-heading font-extrabold tnum text-ink">{roi(r, cap)}</p>
          <p className="text-xs text-ink-muted">ROI, year 1</p>
        </div>
        <div>
          <p className="font-heading font-extrabold tnum text-ink">{payback(r)}</p>
          <p className="text-xs text-ink-muted">payback</p>
        </div>
      </div>
      <p className="mt-2 text-sm text-ink">
        <strong className="font-heading font-extrabold tnum">{money(r.threeYearNet)}</strong> <span className="text-xs text-ink-muted">net over 3 years</span>
      </p>
      <p className="mt-3 text-xs leading-snug text-ink-muted">{note}</p>
    </div>
  );
}

function CostRow({ label, note, value, strong }: { label: string; note: string; value: string; strong?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-2.5">
      <div>
        <dt className={cn("text-ink", strong ? "font-extrabold" : "font-semibold")}>{label}</dt>
        <dd className="text-xs text-ink-muted">{note}</dd>
      </div>
      <dd className={cn("shrink-0 font-heading tnum text-ink", strong ? "text-lg font-black" : "font-extrabold")}>{value}</dd>
    </div>
  );
}

function NextStep({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <li className="flex gap-3">
      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-accent text-xs font-black text-tj-navy">{n}</span>
      <span>
        <strong className="block">{title}</strong>
        <span className="text-ink-muted">{children}</span>
      </span>
    </li>
  );
}

function Tick() {
  return <span className="mr-1.5 font-black text-accent">✓</span>;
}
