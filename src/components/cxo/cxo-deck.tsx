import {
  CalendarCheck,
  Check,
  Clock,
  Gauge,
  Hourglass,
  Landmark,
  LineChart,
  Percent,
  Receipt,
  Rocket,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { CompanyLogo } from "@/components/brand/company-logo";
import { Bar, Reveal } from "@/components/motion/reveal";
import { costToday, type CalcResult, type Settings } from "@/lib/calculator";
import { rateLabel, regionForRate, teamRates } from "@/lib/regions";
import { cn, fmt } from "@/lib/utils";
import { AREA_ICON, OUTCOME } from "./area-story";
import { CoverFact, GlassRing, NextStep, Slide, SlideTitle, Stat, lineByLine } from "./deck-parts";

/** $2.35B, $641M, $27.9M, $239k: never more than three significant figures. */
const money = (v: number) => fmt.usdShort(v).replace("K", "k");
const intl = (v: number) => Math.round(v).toLocaleString("en-US");
/** 11.1 million, 52,300, 940: rounded to what anyone would say out loud. */
const roundHours = (v: number) =>
  v >= 1e6 ? `${(v / 1e6).toFixed(1)} million` : intl(v >= 1e4 ? Math.round(v / 100) * 100 : v);
/** "Invoicing" reads "invoicing" inside a sentence; "HR" and "IT" stay as they are. */
const midSentence = (name: string) => name.replace(/^[A-Z](?=[a-z])/, (c) => c.toLowerCase());
const pctText = (v: number) => `${Math.round(v * 100)}%`;

/**
 * The CXO summary slides: the answer first, then the numbers, three years, where the value comes from,
 * why it holds and where to start. Used by the shared CXO page and by the prospect's
 * link, so both always show the same thing for the same numbers.
 */
export function CxoDeck({
  company,
  domain = null,
  logoUrl = null,
  r,
  settings,
}: {
  company: string;
  domain?: string | null;
  logoUrl?: string | null;
  r: CalcResult;
  settings: Settings;
}) {
  const counted = r.rows.filter((x) => x.counted > 0).sort((a, b) => b.counted - a.counted);
  const hoursBack = counted.reduce((a, x) => a + x.hoursSaved * x.capFactor, 0);
  const people = counted.reduce((a, x) => a + x.people * x.capFactor, 0);
  // Where to start: the two biggest areas, or the only one.
  const first = counted.slice(0, 2);
  const firstSaved = first.reduce((a, x) => a + x.counted, 0);
  const safetyPct = Math.round(r.safety * 100);
  // The calculator's two numbers: what the work costs today, and how much of it AI saves.
  const areas = r.rows
    .filter((x) => x.basis !== "missing")
    .map((x) => ({ row: x, now: costToday(x, r) }))
    .sort((a, b) => b.row.counted - a.row.counted);
  const costNow = areas.reduce((a, x) => a + x.now, 0);
  const saved = r.costSavings;
  const savedShare = costNow > 0 ? saved / costNow : 0;
  const workOf = `${intl(people >= 100 ? Math.round(people / 10) * 10 : people)} full-time people`;

  return (
    <>
      {/* Slide 1, the cover: what the work costs today, what AI saves, and the time it gives back */}
      <section className="avoid-break grid gap-4 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)] print:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
        <div className="flex flex-col justify-center rounded-[28px] bg-white p-8 shadow-[0_10px_40px_rgb(60_70_160/0.08)] md:p-12">
          <div {...lineByLine(0)} className="animate-build flex items-center gap-3">
            <CompanyLogo name={company} domain={domain} logoUrl={logoUrl} className="h-11 w-11 rounded-xl" />
            <p className="text-sm font-semibold text-deck-blue">AI reimagination case · Prepared for {company}</p>
          </div>
          {/* The story builds line by line: the cost today, what AI saves, then the time it gives back. */}
          <h1 className="mt-5 text-[2.1rem] font-bold leading-[1.12] tracking-[-0.02em] text-deck-ink md:text-[2.75rem]">
            <span {...lineByLine(1)} className="animate-build block">
              {money(costNow)} a year on this work today.
            </span>
            <span {...lineByLine(2)} className="animate-build block">
              AI saves {money(saved)} of it.
            </span>
            <span {...lineByLine(3)} className="animate-build block text-deck-navy">
              {roundHours(hoursBack)} hours given back every year.
            </span>
          </h1>
          <p
            {...lineByLine(4)}
            className="animate-build mt-7 max-w-2xl text-lg leading-relaxed text-deck-ink/80 md:text-xl"
          >
            Techjays AI takes repetitive work off {company}&apos;s teams: {pctText(savedShare)} of the cost of the time
            they spend on these tasks today, at public pay rates and with only the savings Techjays has already proven
            elsewhere.
          </p>
        </div>
        <div className="relative overflow-hidden rounded-[28px] bg-deck-purple p-6 md:p-8">
          <GlassRing className="-right-20 -top-24 w-[300px] rotate-12 md:w-[340px]" />
          <div className="relative flex h-full flex-col justify-center gap-3">
            <CoverFact
              i={5}
              icon={Users}
              label="Time given back"
              value={people >= 1 ? `About ${workOf}` : `${roundHours(hoursBack)} hours a year`}
              note={
                people >= 1
                  ? `${roundHours(hoursBack)} hours a year, freed for higher-value work`
                  : "Across the areas in scope"
              }
            />
            <CoverFact
              i={6}
              icon={Rocket}
              label="Time to value"
              value={`Live in ${r.monthsToLive} months`}
              note={`Savings start in month ${r.monthsToLive + 1}`}
            />
            <CoverFact
              i={7}
              icon={LineChart}
              label="Over three years"
              value={`${money(r.threeYearValue)} saved`}
              note={`${money(r.year1Value)} in year one, then ${money(saved)} a year`}
            />
          </div>
        </div>
      </section>

      {/* Slide 2: cost today, saved by AI, hours given back, three years; then the same, area by area */}
      <Slide>
        <SlideTitle title="The Numbers That Matter" kicker={`for ${company}`} />
        <div className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-4 print:grid-cols-4">
          <Stat
            icon={Receipt}
            value={money(costNow)}
            label="Cost of this work today, a year"
            sub={`Staff time on these tasks across ${intl(areas.length)} areas, at ${r.mixedRates ? "each team's regional rate" : `$${r.costPerHour.toFixed(2)} an hour`}`}
          />
          <Stat
            icon={Wallet}
            hot
            value={money(saved)}
            label="Saved by AI, a year"
            sub={`${pctText(savedShare)} of today's cost · ${roundHours(hoursBack)} hours given back`}
          />
          <Stat
            icon={Clock}
            value={roundHours(hoursBack)}
            label="Hours given back, a year"
            sub={people >= 1 ? `The work of about ${workOf}` : "Across the areas in scope"}
          />
          <Stat
            icon={CalendarCheck}
            value={money(r.threeYearValue)}
            label="Saved over three years"
            sub={`${money(r.year1Value)} in year one, after ${r.monthsToLive} months to go live, then ${money(saved)} a year`}
          />
        </div>

        <h3 className="mt-10 text-xl font-bold text-deck-blue">What you&apos;re spending at the moment</h3>
        <p className="mt-1 text-sm text-deck-ink/70">Per area, a year: the cost of the work today and what AI saves.</p>
        <div className="mt-4 overflow-x-auto rounded-[22px] border border-deck-line bg-white">
          <table className="w-full min-w-[640px] text-sm tnum">
            <thead>
              <tr className="border-b border-deck-line text-left text-xs text-deck-ink/60">
                <th className="py-3 pl-5 pr-3 font-medium">Area</th>
                <th className="px-3 py-3 text-right font-medium">Team</th>
                <th className="px-3 py-3 text-right font-medium">Time on task</th>
                <th className="px-3 py-3 text-right font-medium">Rate / hour</th>
                <th className="px-3 py-3 text-right font-medium">Cost today</th>
                <th className="px-3 py-3 text-right font-semibold text-deck-ink">Saved by AI</th>
                <th className="py-3 pl-3 pr-5 text-right font-medium">Share saved</th>
              </tr>
            </thead>
            <tbody>
              {areas.map(({ row, now }) => {
                const Icon = AREA_ICON[row.id];
                return (
                  <tr key={row.id} className="avoid-break border-b border-deck-line last:border-0 even:bg-deck-sky/40">
                    <td className="py-2.5 pl-5 pr-3">
                      <span className="flex items-center gap-3">
                        <Icon className="h-5 w-5 shrink-0 text-deck-blue" strokeWidth={1.7} />
                        <span className="min-w-0">
                          <span className="block font-semibold text-deck-ink">{row.name}</span>
                          <span className="block text-xs text-deck-ink/60">{OUTCOME[row.id]}</span>
                        </span>
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-right text-deck-ink">
                      {row.basis === "discovery" ? "from the call" : intl(row.staff)}
                    </td>
                    <td className="px-3 py-2.5 text-right text-deck-ink">
                      {row.basis === "discovery"
                        ? `${intl(row.estimates ?? 0)} × ${intl(row.minutes ?? 0)} min`
                        : pctText(row.timeShare)}
                    </td>
                    <td className="px-3 py-2.5 text-right text-deck-ink">${row.rate.toFixed(2)}</td>
                    <td className="px-3 py-2.5 text-right text-deck-ink/80">{money(now)}</td>
                    <td className="px-3 py-2.5 text-right font-bold text-deck-ink">{money(row.counted)}</td>
                    <td className="py-2.5 pl-3 pr-5">
                      <span className="flex items-center justify-end gap-2">
                        <span className="text-xs text-deck-ink/70">{now > 0 ? pctText(row.counted / now) : "–"}</span>
                        <Bar
                          value={now > 0 ? Math.min(1, row.counted / now) : 0}
                          className="bg-deck-blue"
                          trackClassName="h-1.5 w-16 bg-deck-lilac"
                        />
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-deck-ink/70 bg-deck-sky/50">
                <td className="py-3 pl-5 pr-3 font-bold text-deck-ink" colSpan={4}>
                  Every area, a year
                </td>
                <td className="px-3 py-3 text-right font-semibold text-deck-ink">{money(costNow)}</td>
                <td className="px-3 py-3 text-right text-base font-bold text-deck-blue">{money(saved)}</td>
                <td className="py-3 pl-3 pr-5 text-right text-xs font-semibold text-deck-ink">{pctText(savedShare)}</td>
              </tr>
            </tfoot>
          </table>
        </div>
        <p className="mt-2 text-xs text-deck-ink/60">
          Cost today = team × work hours × time on task ×{" "}
          {r.mixedRates
            ? `the team's rate ($${r.costPerHour.toFixed(2)} an hour; ${teamRates(r)
                .map((t) => `${t.label} $${t.rate.toFixed(2)}`)
                .join(", ")})`
            : `$${r.costPerHour.toFixed(2)} an hour`}
          . Saved by AI ={" "}
          {r.safety < 1
            ? `only ${safetyPct}% of the time Techjays has cut for other clients, and no team frees`
            : "cost today × the AI time cut for that kind of work, and no team frees"}{" "}
          more than {Math.round(settings.cap_dept_share * 100)}% of its time.
        </p>
      </Slide>

      {/* Slide 3: why the numbers hold, as the deck's "The Difference We Bring" band */}
      <Slide>
        <SlideTitle title="Why You Can Trust These Numbers" />
        <div className="mt-7 grid gap-3 rounded-[28px] border border-deck-line bg-deck-sky/60 p-3 lg:grid-cols-[200px_minmax(0,1fr)] print:grid-cols-[200px_minmax(0,1fr)]">
          <div className="flex items-center rounded-[20px] bg-white p-6">
            <p className="text-2xl font-bold leading-tight text-deck-blue">Built to be conservative</p>
          </div>
          <div className="grid gap-3 md:grid-cols-2 print:grid-cols-2">
            {trustPoints(r, settings).map((t) => (
              <div
                key={t.title}
                className="flex items-start gap-4 rounded-[20px] bg-white p-4 md:last:odd:col-span-2 print:last:odd:col-span-2"
              >
                <span
                  className={cn("flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-white", t.tone)}
                >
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

      {/* Slide 4: where to start, from the calculator's two biggest areas */}
      <Reveal className="print-break avoid-break grid gap-4 overflow-hidden rounded-[28px] bg-deck-slide lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)] print:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)]">
        <div className="flex flex-col justify-center p-8 md:p-10">
          <div>
            <h2 className="text-[2rem] font-bold leading-[1.1] tracking-[-0.02em] text-deck-ink md:text-[2.6rem]">
              Where should AI create
              <span className="block text-deck-bright">value first at {company}?</span>
            </h2>
            <p className="mt-5 max-w-md text-lg leading-relaxed text-deck-ink/80">
              Start with {first.map((x) => midSentence(x.name)).join(", then ")}:{" "}
              {first.length === 1 ? "the biggest cost saving" : "the two biggest cost savings"}, worth{" "}
              {money(firstSaved)} a year.
            </p>
          </div>
        </div>
        <div className="relative overflow-hidden bg-deck-purple p-6 md:rounded-tl-[44px] md:p-8">
          <GlassRing className="-bottom-44 -right-32 w-[300px] -rotate-12 md:w-[340px]" />
          <div className="relative">
            <div
              className="mx-auto hidden max-w-[80%] items-center sm:grid print:grid"
              style={{ gridTemplateColumns: `repeat(${first.length + 1}, minmax(0, 1fr))` }}
            >
              {Array.from({ length: first.length + 1 }, (_, i) => (
                <div key={i} className="relative flex justify-center">
                  {i < first.length && (
                    <span className="absolute left-1/2 top-1/2 h-px w-full bg-white/80" aria-hidden />
                  )}
                  <span className="relative flex h-9 w-9 items-center justify-center rounded-full bg-white text-[#6872FF]">
                    <Check className="h-5 w-5" strokeWidth={2.5} />
                  </span>
                </div>
              ))}
            </div>
            <ol
              className={cn(
                "mt-5 grid gap-3",
                first.length === 1 ? "sm:grid-cols-2 print:grid-cols-2" : "sm:grid-cols-3 print:grid-cols-3",
              )}
            >
              {first.map((x, i) => (
                <NextStep key={x.id} icon={AREA_ICON[x.id]} title={`${i === 0 ? "Start" : "Then"}: ${x.name}`}>
                  {`${money(x.counted)} a year, ${intl(x.hoursSaved * x.capFactor)} hours given back.`}
                </NextStep>
              ))}
              <NextStep icon={Rocket} title={`Live in ${r.monthsToLive} months`}>
                Savings start in month {r.monthsToLive + 1}.
              </NextStep>
            </ol>
            <p className="mt-6 text-center text-2xl font-bold text-white md:text-3xl">
              {money(firstSaved)} a year from the first {first.length === 1 ? "area" : "two areas"}
            </p>
          </div>
        </div>
      </Reveal>
    </>
  );
}

/** Why the numbers hold: what the calculator leaves out or keeps low on purpose. */
function trustPoints(
  r: CalcResult,
  settings: Settings,
): { icon: LucideIcon; tone: string; title: string; text: string }[] {
  return [
    // Only on summaries shared before the safety cut was retired.
    ...(r.safety < 1
      ? [
          {
            icon: Percent,
            tone: "bg-[#6872FF]",
            title: `Only ${Math.round(r.safety * 100)}% of proven savings counted`,
            text: "Of the time savings Techjays has delivered for other clients, the rest is left out as a safety margin.",
          },
        ]
      : []),
    {
      icon: Landmark,
      tone: "bg-[#191A42]",
      title: "Public pay rates, not your salaries",
      text:
        (r.rateFrom === "people"
          ? `Staff cost follows where your employees work: public pay rates for each region, $${r.costPerHour.toFixed(2)} an hour on average, with benefits.`
          : regionForRate(r.costPerHour)?.key === "us"
            ? `Staff cost uses the US government average: $${r.costPerHour.toFixed(2)} an hour with benefits.`
            : `Staff cost uses ${rateLabel(r.costPerHour)}, with benefits.`) +
        (r.mixedRates
          ? ` ${teamRates(r)
              .map((t) => t.text)
              .join("; ")}.`
          : ""),
    },
    {
      icon: Gauge,
      tone: "bg-[#4048C8]",
      title: "Every team capped",
      text: `No team is assumed to free more than ${Math.round(settings.cap_dept_share * 100)}% of its time.`,
    },
    {
      icon: Hourglass,
      tone: "bg-[#E3A03C]",
      title: "No value while it is built",
      text: `Year 1 counts nothing for the ${r.monthsToLive} months it takes to go live.`,
    },
  ];
}
