import type { Metadata } from "next";
import { Figtree } from "next/font/google";
import {
  BarChart3,
  Briefcase,
  Cog,
  Megaphone,
  Monitor,
  Scale,
  Calculator,
  CalendarCheck,
  Check,
  Clock,
  DollarSign,
  FileText,
  Gauge,
  Headphones,
  Hourglass,
  Landmark,
  LineChart,
  Map as MapIcon,
  Percent,
  Receipt,
  Rocket,
  ShieldCheck,
  Sparkles,
  Target,
  TrendingUp,
  Trophy,
  Truck,
  UserPlus,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";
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
import { TechJaysLogo } from "@/components/brand/logos";
import { PrintButton } from "@/components/cxo/print-button";
import { NetChart } from "@/components/cxo/net-chart";
import { Bar, Reveal } from "@/components/motion/reveal";
import { cn, fmt } from "@/lib/utils";

export const dynamic = "force-dynamic";

// The TechJays corporate deck sets everything in a round geometric sans; Figtree is the closest open match.
const deckFont = Figtree({ subsets: ["latin"], weight: ["400", "500", "600", "700", "800"], variable: "--font-deck" });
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
const times = (v: number | null) =>
  (v == null ? "–" : v >= 100 ? `${Math.round(v).toLocaleString("en-US")}×` : `${v.toFixed(1)}×`).replace("-", "−");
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
  B11: "Specs, change requests and technical documents drafted for engineers",
  B12: "IT helpdesk tickets answered and routed automatically",
  B13: "Marketing copy and content drafted in minutes",
  B14: "Contracts and compliance documents checked automatically",
  B15: "Executive reports and briefings that build themselves",
};

// CXO view of a saved business case: the answer first, the maths in the appendix.
export default async function SharePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  // Development only: /share/preview shows the page on sample data, without the database.
  const preview = id === "preview" && process.env.NODE_ENV !== "production";
  if (!preview && !/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const data = preview
    ? previewResult()
    : (
        await createAdminClient()
          .from("calculator_results")
          .select("id, session_id, inputs, settings, outputs, computed_at")
          .eq("id", id)
          .maybeSingle()
      ).data;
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
  const origins = Object.fromEntries(meta.fields.map((f) => [f.field, f.origin]));
  const range = calculateRange({ inputs: values, origins, settings, areas: ALL_AREAS, price: meta.price_usd ?? 0 });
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

  const trust: { icon: LucideIcon; tone: string; title: string; text: string }[] = [
    {
      icon: Percent,
      tone: "bg-[#3F8EF0]",
      title: `Only ${safetyPct}% of proven savings counted`,
      text: "Of the time savings TechJays has delivered for other clients, the rest is left out as a safety margin.",
    },
    {
      icon: Landmark,
      tone: "bg-[#8B6CF0]",
      title: "Public pay rates, not your salaries",
      text: `Staff cost uses the US government average: $${r.costPerHour.toFixed(2)} an hour with benefits.`,
    },
    {
      icon: Gauge,
      tone: "bg-[#E5574F]",
      title: "Every team capped",
      text: `No team is assumed to free more than ${Math.round(settings.cap_dept_share * 100)}% of its time.`,
    },
    ...(r.profitNewRevenue > 0
      ? [
          {
            icon: TrendingUp,
            tone: "bg-[#3BAA6A]",
            title: "Profit, not sales",
            text: `Extra sales count at a ${Math.round(settings.gross_margin * 100)}% margin, never more than the cost savings.`,
          },
        ]
      : []),
    {
      icon: Hourglass,
      tone: "bg-[#F08A2E]",
      title: "No value while it is built",
      text: `Year 1 counts nothing for the ${r.monthsToLive} months it takes to go live.`,
    },
    {
      icon: Receipt,
      tone: "bg-[#1FA6A0]",
      title: "Every cost counted",
      text: `The build, ${company}'s own team time and the yearly running cost.`,
    },
  ];

  return (
    <Shell company={company} date={date}>
      {/* Slide 1, the cover: the answer in one line */}
      <section className="avoid-break grid gap-4 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)] print:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
        <div className="flex flex-col justify-center rounded-[28px] bg-white p-8 shadow-[0_10px_40px_rgb(60_70_160/0.08)] md:p-12">
          <p {...build(0)} className="animate-build text-sm font-semibold text-deck-blue">Business case · Prepared for {company}</p>
          {/* The story builds line by line: the gain, the year, the three-year total, then why. */}
          <h1 className="mt-5 text-[2.6rem] font-bold leading-[1.08] tracking-[-0.02em] text-deck-ink md:text-[3.6rem]">
            <span {...build(1)} className="animate-build block">{money(r.year1Profit)} net gain.</span>
            <span {...build(2)} className="animate-build block">In year one.</span>
            <span {...build(3)} className="animate-build block text-deck-navy">{money(r.threeYearNet)} over three years.</span>
          </h1>
          <p {...build(4)} className="animate-build mt-7 max-w-2xl text-lg leading-relaxed text-deck-ink/80 md:text-xl">
            {hoursBack > 0 ? (
              <>
                TechJays AI takes repetitive work off {company}&apos;s teams
                {r.profitNewRevenue > 0 ? " and helps them win more of the work they already compete for" : ""}. Every cost is counted: the
                build, {company}&apos;s own team time, and running costs.
              </>
            ) : (
              <>
                TechJays AI helps {company} win more of the work it already competes for. Every cost is counted: the build, {company}&apos;s
                own team time, and running costs.
              </>
            )}
          </p>
        </div>
        <div className="relative overflow-hidden rounded-[28px] bg-deck-purple p-6 md:p-8">
          <Ring className="-right-16 -top-16 h-64 w-64" />
          <div className="relative flex h-full flex-col justify-center gap-3">
            {hoursBack > 0 && (
              <CoverFact
                i={5}
                icon={Clock}
                label="Time given back"
                value={`${roundHours(hoursBack)} hours a year`}
                note={people >= 1 ? `The work of about ${intl(people >= 100 ? Math.round(people / 10) * 10 : people)} full-time people` : "Across the areas in scope"}
              />
            )}
            <CoverFact i={6} icon={Rocket} label="Time to value" value={`Live in ${r.monthsToLive} months`} note={paybackNote(r)} />
            <CoverFact
              i={7}
              icon={Target}
              label="Range, net gain year one"
              value={`${money(range.conservative.year1Profit)} – ${money(range.upside.year1Profit)}`}
              note="Conservative to upside case, same company facts"
            />
          </div>
        </div>
      </section>

      {/* Slide 2: the four numbers, as the deck's stat tiles */}
      <Slide>
        <SlideTitle title="The Numbers That Matter" kicker={`for ${company}`} />
        <div className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-4 print:grid-cols-4">
          <Stat icon={Wallet} hot value={money(r.year1Profit)} label="Net gain, year 1" sub={`${money(r.year1Value)} of value − ${money(r.year1Cost)} all-in cost`} />
          {roiTooHigh ? (
            <Stat icon={Receipt} value={money(r.year1Cost)} label="All-in cost, year 1" sub={`Build, ${company}'s team time and ${12 - r.monthsToLive} months of running cost`} />
          ) : (
            <Stat icon={TrendingUp} value={roi(r, settings.roi_flag)} label="Return on investment, year 1" sub={`Every $1 spent in year 1 returns ${dollars(r.roiYear1)} on top`} />
          )}
          <Stat
            icon={CalendarCheck}
            value={payback(r)}
            label="Payback, from signing"
            sub={`${r.monthsToLive} months to go live, then ${money(r.monthlyValue - r.runningCostYear / 12)} a month after running costs`}
          />
          <Stat
            icon={LineChart}
            value={money(r.threeYearNet)}
            label="Net gain over 3 years"
            sub={`${money(r.threeYearValue)} of value − ${money(r.threeYearCost)} of cost${roiTooHigh ? "" : ` · ${times(r.roi3y)} ROI`}`}
          />
        </div>

        <h3 className="mt-10 text-xl font-bold text-deck-blue">
          {range.conservative.year1Profit > 0 ? "Even in the conservative case, it pays back in year one" : "From conservative to upside"}
        </h3>
        <div className="mt-5 grid gap-6 md:grid-cols-3 print:grid-cols-3">
          <Case
            cap={settings.roi_flag}
            name="Conservative"
            shadow="shadow-[10px_10px_0_0_#FBE1C4]"
            r={range.conservative}
            note={`AI saves ${Math.round(settings.scenario_low * 100)}% of what TechJays has delivered before. Cost savings only: no extra revenue counted.`}
          />
          <Case
            cap={settings.roi_flag}
            name="Expected"
            shadow="shadow-[10px_10px_0_0_#D8D2F4]"
            r={r}
            main
            note="TechJays' published results, after the safety margin. The case used on this page."
          />
          <Case
            cap={settings.roi_flag}
            name="Upside"
            shadow="shadow-[10px_10px_0_0_#D3EBCF]"
            r={range.upside}
            note={`AI saves ${Math.round(settings.scenario_high * 100)}% of TechJays' published results, as the best customers see.`}
          />
        </div>
      </Slide>

      {/* Slide 3: three years */}
      <Slide>
        <SlideTitle title="Three Years at a Glance" kicker="every cost paid, every month of value counted" />
        <div className="mt-7">
          <div className="rounded-[22px] border border-deck-line bg-white p-5 md:p-6">
            <p className="text-sm font-semibold text-deck-ink">Running total, month by month</p>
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
                <tr className="border-b border-deck-line text-left text-xs text-deck-ink/60">
                  <th className="py-2 font-medium" />
                  {r.years.map((y) => (
                    <th key={y.year} className="py-2 text-right font-medium">Year {y.year}</th>
                  ))}
                  <th className="py-2 text-right font-semibold text-deck-ink">Total</th>
                </tr>
              </thead>
              <tbody>
                <tr className="border-b border-deck-line">
                  <td className="py-2 text-deck-ink/70">Value</td>
                  {r.years.map((y) => <td key={y.year} className="py-2 text-right text-deck-ink">{money(y.value)}</td>)}
                  <td className="py-2 text-right font-semibold text-deck-ink">{money(r.threeYearValue)}</td>
                </tr>
                <tr className="border-b border-deck-line">
                  <td className="py-2 text-deck-ink/70">Cost</td>
                  {r.years.map((y) => <td key={y.year} className="py-2 text-right text-deck-ink">−{money(y.cost)}</td>)}
                  <td className="py-2 text-right font-semibold text-deck-ink">−{money(r.threeYearCost)}</td>
                </tr>
                <tr>
                  <td className="py-2 font-bold text-deck-ink">Net gain</td>
                  {r.years.map((y) => <td key={y.year} className="py-2 text-right font-bold text-deck-ink">{money(y.net)}</td>)}
                  <td className="py-2 text-right text-base font-bold text-deck-blue">{money(r.threeYearNet)}</td>
                </tr>
              </tbody>
            </table>
            <p className="mt-2 text-xs text-deck-ink/60">Years 2 and 3 assume no growth and no price rises: the same value and running cost as a full year 1.</p>
          </div>
        </div>
      </Slide>

      {/* Slide 4: where the value comes from, as the deck's client-results cards */}
      <Slide>
        <SlideTitle title="Where the Value Comes From" kicker="largest first, a year once live" />
        <div className="mt-7 grid gap-4 md:grid-cols-2 lg:grid-cols-3 print:mt-3 print:grid-cols-5 print:gap-2">
          {counted.map((x) => {
            const Icon = AREA_ICON[x.id] ?? Sparkles;
            return (
              <div key={x.id} className="avoid-break rounded-[20px] bg-deck-lilac p-5 print:rounded-[14px] print:p-3">
                <Icon className="h-9 w-9 text-deck-blue print:h-6 print:w-6" strokeWidth={1.6} />
                <p className="mt-3 text-lg font-bold leading-snug text-deck-ink print:mt-1.5 print:text-[13px]">{nameOf(x.id)}</p>
                <p className="mt-1 text-[15px] leading-snug text-deck-ink/80 print:text-[11px]">
                  {OUTCOME[x.id]}: <strong className="font-bold text-deck-ink">{money(x.counted)} a year</strong>
                  {x.kind === "hours" ? (
                    <>
                      , <strong className="font-bold text-deck-ink">{intl(x.hoursSaved * x.capFactor)} hours</strong> given back.
                    </>
                  ) : (
                    " in profit on new revenue."
                  )}
                </p>
                <Bar value={Math.max(0.03, x.counted / maxCounted)} className="bg-deck-blue" trackClassName="mt-3 h-1.5 bg-white/80 print:mt-2" />
              </div>
            );
          })}
        </div>
      </Slide>

      {/* Slide 5: why the numbers hold, as the deck's "The Difference We Bring" band */}
      <Slide>
        <SlideTitle title="Why You Can Trust These Numbers" />
        <div className="mt-7 grid gap-3 rounded-[28px] border border-deck-line bg-deck-sky/60 p-3 lg:grid-cols-[200px_minmax(0,1fr)] print:grid-cols-[200px_minmax(0,1fr)]">
          <div className="flex items-center rounded-[20px] bg-white p-6">
            <p className="text-2xl font-bold leading-tight text-deck-blue">Built to be conservative</p>
          </div>
          <div className="grid gap-3 md:grid-cols-2 print:grid-cols-2">
            {trust.map((t) => (
              <div key={t.title} className="flex items-start gap-4 rounded-[20px] bg-white p-4">
                <span className={cn("flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-white", t.tone)}>
                  <t.icon className="h-5 w-5" strokeWidth={1.8} />
                </span>
                <span>
                  <strong className="block text-[15px] font-bold text-deck-ink">{t.title}</strong>
                  <span className="text-sm leading-snug text-deck-ink/75">{t.text}</span>
                </span>
              </div>
            ))}
          </div>
        </div>
      </Slide>

      {/* Slide 6: where to start, from the calculator's two biggest areas */}
      <Reveal as="section" className="print-break avoid-break grid gap-4 overflow-hidden rounded-[28px] bg-deck-slide lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)] print:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)]">
        <div className="flex flex-col justify-center p-8 md:p-10">
          <div>
            <h2 className="text-[2rem] font-bold leading-[1.1] tracking-[-0.02em] text-deck-ink md:text-[2.6rem]">
              Where should AI create
              <span className="block text-deck-bright">value first at {company}?</span>
            </h2>
            <p className="mt-5 max-w-md text-lg leading-relaxed text-deck-ink/80">
              Start with {firstTwo.map((x) => nameOf(x.id).replace(/^./, (c) => c.toLowerCase())).join(", then ")}: the two biggest{" "}
              {firstTwo.every((x) => x.kind === "hours") ? "cost savings" : "areas"}, worth {money(firstTwo.reduce((a, x) => a + x.counted, 0))} a year.
            </p>
          </div>
        </div>
        <div className="relative overflow-hidden bg-deck-purple p-6 md:rounded-tl-[44px] md:p-8">
          <Ring className="-right-10 -top-20 h-72 w-72" />
          <div className="relative">
            <div
              className="mx-auto hidden max-w-[80%] items-center sm:grid print:grid"
              style={{ gridTemplateColumns: `repeat(${firstTwo.length + 1}, minmax(0, 1fr))` }}
            >
              {Array.from({ length: firstTwo.length + 1 }, (_, i) => (
                <div key={i} className="relative flex justify-center">
                  {i < firstTwo.length && <span className="absolute left-1/2 top-1/2 h-px w-full bg-white/80" aria-hidden />}
                  <span className="relative flex h-9 w-9 items-center justify-center rounded-full bg-white text-[#9B7FD9]">
                    <Check className="h-5 w-5" strokeWidth={2.5} />
                  </span>
                </div>
              ))}
            </div>
            <ol className={cn("mt-5 grid gap-3", firstTwo.length === 1 ? "sm:grid-cols-2 print:grid-cols-2" : "sm:grid-cols-3 print:grid-cols-3")}>
              {firstTwo.map((x, i) => (
                <NextStep key={x.id} icon={AREA_ICON[x.id] ?? Sparkles} title={`${i === 0 ? "Start" : "Then"}: ${nameOf(x.id)}`}>
                  {money(x.counted)} a year
                  {x.kind === "hours" ? `, ${intl(x.hoursSaved * x.capFactor)} hours given back` : " in profit on new revenue"}.
                </NextStep>
              ))}
              <NextStep icon={Rocket} title={`Live in ${r.monthsToLive} months`}>
                Value starts in month {r.monthsToLive + 1}
                {r.paybackMonths != null ? `; paid back by month ${Math.ceil(r.paybackMonths)}` : ""}.
              </NextStep>
            </ol>
            <p className="mt-6 text-center text-2xl font-bold text-white md:text-3xl">
              {money(firstTwo.reduce((a, x) => a + x.counted, 0))} a year from the first {firstTwo.length === 1 ? "area" : "two areas"}
            </p>
          </div>
        </div>
      </Reveal>

      {/* Appendix */}
      <details className="print-break group rounded-[28px] bg-white p-6 shadow-[0_10px_40px_rgb(60_70_160/0.06)] md:p-8">
        <summary className="cursor-pointer list-none text-2xl font-bold text-deck-ink">
          <span className="no-print mr-2 inline-block text-deck-blue transition group-open:rotate-90">›</span>
          Appendix: <span className="text-deck-blue">how every number is calculated</span>
        </summary>
        <div className="mt-5 space-y-3">
          <Legend />
          <CalcSteps r={r} staffTone={staffTone} scenario="base" />
          <CostPerEmployeeStep r={r} />
          <Footnotes r={r} company={company} staffLine={staffSummary(values)} />
        </div>
      </details>
    </Shell>
  );
}

// ---------- Pieces, in the style of the TechJays corporate deck ------------------------

const AREA_ICON: Record<string, LucideIcon> = {
  B1: Calculator,
  B2: Trophy,
  B3: FileText,
  B4: Users,
  B5: DollarSign,
  B6: BarChart3,
  B7: Headphones,
  B8: UserPlus,
  B9: Truck,
  B10: MapIcon,
  B11: Cog,
  B12: Monitor,
  B13: Megaphone,
  B14: Scale,
  B15: Briefcase,
};

function Shell({ company, date, children }: { company: string; date: string; children: React.ReactNode }) {
  return (
    <div className={cn(deckFont.variable, "deck flex min-h-screen flex-col bg-deck-page font-sans text-deck-ink")}>
      {/* The deck is light only: a dark-theme preference from the calculator does not apply here. */}
      <script dangerouslySetInnerHTML={{ __html: "document.documentElement.classList.remove('dark')" }} />
      <header>
        <div className="mx-auto flex max-w-[1240px] flex-wrap items-center gap-4 px-5 pb-2 pt-7 md:px-8">
          <div>
            <TechJaysLogo variant="dark" className="h-8 [filter:brightness(0)]" />
            <p className="mt-1 pl-[46px] text-[11px] font-medium text-deck-ink">The AI Reimagination Company</p>
          </div>
          <div className="ml-auto flex items-center gap-4">
            <span className="text-sm text-deck-ink/70">
              Business case for <strong className="font-semibold text-deck-ink">{company}</strong> · {date}
            </span>
            <PrintButton tone="light" />
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-[1240px] flex-1 space-y-6 px-5 py-6 md:px-8 md:py-8">{children}</main>
      <footer>
        <div className="mx-auto flex max-w-[1240px] flex-wrap items-center justify-between gap-3 px-5 py-6 text-xs text-deck-ink/60 md:px-8">
          <span>Prepared by TechJays for {company} · Confidential · Estimates, not a guarantee of results</span>
        </div>
      </footer>
    </div>
  );
}

/** One "slide": the deck's white canvas with a soft lavender wash, one per printed page. */
function Slide({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <Reveal as="section" className={cn("print-break rounded-[28px] bg-deck-slide p-6 md:p-10", className)}>
      {children}
    </Reveal>
  );
}

/** The cover's line-by-line build: CSS only, so it runs with the HTML (globals.css, .animate-build). */
function build(i: number) {
  return { style: { animationDelay: `${120 + i * 150}ms` } };
}

/** Slide title: bold black, with the deck's blue for the second half. */
function SlideTitle({ title, kicker }: { title: string; kicker?: string }) {
  return (
    <h2 className="text-[1.75rem] font-bold leading-tight tracking-[-0.015em] text-deck-ink md:text-[2.1rem]">
      {title}
      {kicker && <span className="text-deck-bright">{` ${kicker}`}</span>}
    </h2>
  );
}

/** The glass ring of the deck's cover, drawn in CSS. */
function Ring({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "pointer-events-none absolute animate-[spin_48s_linear_infinite] rounded-full opacity-80 motion-reduce:animate-none print:animate-none [background:conic-gradient(from_200deg,#ff8ad8,#9a6bff,#5fd0ff,#7d5cff,#ffb36b,#ff8ad8)] [mask:radial-gradient(closest-side,transparent_62%,#000_64%,#000_98%,transparent)]",
        className,
      )}
    />
  );
}

function CoverFact({ icon: Icon, label, value, note, i }: { icon: LucideIcon; label: string; value: string; note: string; i: number }) {
  return (
    <div {...build(i)} className="animate-build flex items-start gap-4 rounded-[20px] bg-white p-4 shadow-[0_8px_24px_rgb(80_40_140/0.18)] transition-transform duration-300 ease-brand hover:-translate-y-0.5">
      <Icon className="mt-0.5 h-7 w-7 shrink-0 text-deck-navy" strokeWidth={1.8} />
      <div>
        <p className="text-xs font-semibold text-deck-ink/60">{label}</p>
        <p className="text-lg font-bold leading-tight tnum text-deck-ink">{value}</p>
        <p className="mt-0.5 text-xs leading-snug text-deck-ink/70">{note}</p>
      </div>
    </div>
  );
}

function IconDot({ icon: Icon }: { icon: LucideIcon }) {
  return (
    <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[#EEEBFD]">
      <Icon className="h-6 w-6 text-deck-blue" strokeWidth={1.8} />
    </span>
  );
}

function Stat({ icon: Icon, value, label, sub, hot }: { icon: LucideIcon; value: string; label: string; sub: string; hot?: boolean }) {
  return (
    <div className={cn("rounded-[20px] p-5", hot ? "bg-deck-blue text-white" : "bg-deck-sky text-deck-ink")}>
      <Icon className={cn("h-8 w-8", hot ? "text-white" : "text-deck-blue")} strokeWidth={1.7} />
      <p className="mt-3 text-[2rem] font-bold leading-none tnum md:text-[2.3rem]">{value}</p>
      <p className="mt-2 text-base font-semibold">{label}</p>
      <p className={cn("mt-1 text-xs leading-snug", hot ? "text-white/80" : "text-deck-ink/70")}>{sub}</p>
    </div>
  );
}

function Case({ name, r, note, main, cap, shadow }: { name: string; r: CalcResult; note: string; main?: boolean; cap: number; shadow: string }) {
  return (
    <div className={cn("rounded-[22px] border bg-white p-5", main ? "border-deck-blue/40" : "border-[#EFE9F6]", shadow)}>
      <div className="flex items-center justify-between gap-2">
        <IconDot icon={main ? Target : name === "Upside" ? TrendingUp : ShieldCheck} />
        {main && <span className="rounded-full bg-deck-blue px-3 py-1 text-xs font-semibold text-white">This case</span>}
      </div>
      <p className="mt-3 text-lg font-bold text-deck-ink">{name}</p>
      <p className="text-[2rem] font-bold leading-tight tnum text-deck-ink">{money(r.year1Profit)}</p>
      <p className="text-sm text-deck-ink/70">net gain, year 1</p>
      <ul className="mt-3 space-y-1 text-sm text-deck-ink">
        <li className="flex items-center gap-2"><i className="h-1.5 w-1.5 rounded-full bg-deck-ink" /> {roi(r, cap)} ROI in year 1</li>
        <li className="flex items-center gap-2"><i className="h-1.5 w-1.5 rounded-full bg-deck-ink" /> Paid back in {payback(r)}</li>
        <li className="flex items-center gap-2"><i className="h-1.5 w-1.5 rounded-full bg-deck-ink" /> {money(r.threeYearNet)} net over 3 years</li>
      </ul>
      <p className="mt-3 text-xs leading-snug text-deck-ink/65">{note}</p>
    </div>
  );
}

function NextStep({ icon: Icon, title, children }: { icon: LucideIcon; title: string; children: React.ReactNode }) {
  return (
    <li className="flex flex-col items-center rounded-[20px] bg-white p-5 text-center shadow-[0_8px_24px_rgb(80_40_140/0.18)]">
      <Icon className="h-10 w-10 text-deck-navy" strokeWidth={1.7} />
      <strong className="mt-3 text-base font-bold leading-tight text-deck-ink">{title}</strong>
      <span className="mt-1.5 text-xs leading-snug text-deck-ink/70">{children}</span>
    </li>
  );
}

/** Sample saved result for the development preview (/share/preview). Made-up numbers. */
function previewResult() {
  const staff: Record<string, number> = {
    total_employees: 6800, locations: 14, growth_12m_pct: 6.2, dept_sales: 420, dept_estimating: 35, dept_admin: 260,
    dept_finance: 180, dept_customer_service: 150, dept_hr: 90, dept_operations: 2400, dept_engineering: 300, dept_it: 120,
    dept_marketing: 60, dept_legal: 25, dept_management: 40,
  };
  return {
    id: "preview",
    session_id: "00000000-0000-0000-0000-000000000000",
    inputs: {
      price_usd: 350_000,
      overrides: {},
      company: { name: "Sample Manufacturing Co", domain: "example.com" },
      fields: Object.entries(staff).map(([field, value]) => ({ field, value, origin: "apollo" })),
    },
    settings: {},
    outputs: { version: 2 },
    computed_at: new Date().toISOString(),
  };
}
