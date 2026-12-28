"use client";
import { useContext } from "react";
import { DEPT_NOUN, PROOF, areaDetail, money, percent } from "@/components/dashboard/area-text";
import { Chip, EditContext } from "@/components/dashboard/chip";
import { Swatch } from "@/components/dashboard/legend";
import { Bar } from "@/components/motion/reveal";
import { SETTING_KIND, costToday, deptRateKey, hoursToday, type CalcResult, type OutputRow } from "@/lib/calculator";
import type { StaffTone, Tone } from "@/lib/tones";
import { cn, fmt } from "@/lib/utils";
import { AREA_ICON } from "./area-story";

/** Where the numbers come from, in the client's words and in the order they are listed under the table. */
const SOURCE: [Tone, string][] = [
  ["yours", "Changed by you"],
  ["prospect", "Your company data"],
  ["ae", "Entered by Techjays"],
  ["public", "Public fact (US government, BLS)"],
  ["techjays", "Techjays fact (published or internal)"],
  ["assumption", "Assumption, to confirm with you"],
];

/** The result's glow, as in the Calculation view: indigo into peach. */
const GLOW = "bg-[linear-gradient(100deg,rgb(104_114_255/0.05),rgb(104_114_255/0.14)_45%,rgb(227_160_60/0.14))]";

/** Points to the note on the most a team can free. Hangs outside the number, so amounts stay aligned. */
function Limited() {
  return <sup className="absolute -right-2 top-0.5 text-[10px] font-semibold">†</sup>;
}

const TH = "whitespace-nowrap px-3 pb-3 pt-1 text-right text-xs font-medium text-deck-ink/60";
const TD = "px-3 py-3 text-right text-sm text-deck-ink/80";
/** Coloured tiles are one size and centred under their heading. */
const TILE = "px-1.5 py-2 text-center";
const CHIP = "w-[72px] whitespace-nowrap";

/**
 * The Calculation view's figures for the CXO summary: the same areas and numbers, laid out to be read, not edited.
 * Today on the left, with AI on the right, one total, in the Calculation view's colours.
 */
export function CalculationTable({
  r,
  staffTone,
  changed = [],
  capShare,
}: {
  r: CalcResult;
  staffTone: StaffTone;
  /** Settings the AE changed for this company: no longer our default estimate. */
  changed?: string[];
  /** The most of a team's time that can be counted as freed. */
  capShare: number;
}) {
  // On a prospect's own link, the numbers they changed in the Calculator tab.
  const yours = useContext(EditContext)?.overridden;
  const setting = (key: OutputRow["share"] | OutputRow["cut"]): Tone =>
    yours?.has(key) ? "yours" : changed.includes(key) ? "ae" : SETTING_KIND[key];
  const typed = (key: string): Tone => (yours?.has(key) ? "yours" : "ae");
  const rate = (row: OutputRow): Tone =>
    yours?.has(deptRateKey(row.dept))
      ? "yours"
      : ({ set: "ae", people: "prospect", default: "public" } as const)[row.rateFrom];

  const rows = r.rows
    .filter((x) => x.basis !== "missing")
    .sort((a, b) => b.counted - a.counted)
    .map((row) => {
      const call = row.basis === "discovery";
      return {
        row,
        staff: call ? `${fmt.int(row.estimates)} quotes` : fmt.int(row.staff),
        staffTone: call ? typed("estimates_per_year") : yours?.has(row.dept) ? "yours" : (staffTone[row.dept] ?? "ae"),
        time: call ? `${fmt.int(row.minutes)} min` : percent(row.timeShare),
        timeTone: call ? typed("minutes_per_estimate") : setting(row.share),
        rateTone: rate(row),
        cutTone: setting(row.cut),
        now: hoursToday(row, r),
        cost: costToday(row, r),
        // As counted, so hours × rate is always the amount next to it.
        saved: row.hoursSaved * row.capFactor,
        // Marked whenever the limit changes a figure shown in the row.
        capped: fmt.int(row.hoursSaved * row.capFactor) !== fmt.int(row.hoursSaved),
      };
    });
  const sum = (f: (x: (typeof rows)[number]) => number) => rows.reduce((a, x) => a + f(x), 0);
  const now = sum((x) => x.now);
  const saved = sum((x) => x.saved);
  const cost = money(sum((x) => x.cost));
  const share = now > 0 ? `${Math.round((saved / now) * 100)}%` : "–";
  const max = Math.max(1, ...rows.map((x) => x.row.counted));
  const sources = SOURCE.filter(([tone]) =>
    rows.some((x) => [x.staffTone, x.timeTone, x.rateTone, x.cutTone].includes(tone)),
  );
  const proof = rows.filter((x) => PROOF[x.row.id]);
  const left = r.rows.filter((x) => x.basis === "missing");

  return (
    <div className="mt-5">
      <div className="overflow-hidden rounded-[22px] border border-deck-line bg-white shadow-[0_10px_40px_rgb(60_70_160/0.06)]">
        {/* Phones, tablets and small windows: one line per area. */}
        <ul className="divide-y divide-deck-line xl:hidden print:hidden">
          {rows.map(({ row, now, saved, cost, capped }) => (
            <li key={row.id} className="flex items-center justify-between gap-4 px-4 py-3 even:bg-tile/45">
              <div className="min-w-0">
                <p className="text-sm font-semibold leading-snug text-deck-ink">{row.name}</p>
                <p className="mt-1 text-xs text-deck-ink/60 tnum">
                  <span className="block sm:inline">
                    {fmt.int(now)} hours today<span className="hidden sm:inline">, </span>
                  </span>
                  <span className="block sm:inline">{fmt.int(saved)} saved</span>
                </p>
              </div>
              <div className={cn("min-w-[84px] shrink-0 rounded-xl px-3 py-1.5 text-right tnum", GLOW)}>
                <p className="relative text-base font-bold leading-snug text-deck-ink">
                  {money(row.counted)}
                  {capped && <Limited />}
                </p>
                <p className="mt-0.5 text-xs text-deck-ink/60">of {money(cost)}</p>
              </div>
            </li>
          ))}
          <li className="flex items-center justify-between gap-4 border-t-2 border-deck-ink/80 bg-deck-sky/50 px-4 py-4 text-deck-ink">
            <div>
              <p className="text-sm font-semibold">Total a year</p>
              <p className="mt-0.5 text-xs text-deck-ink/60 tnum">
                <span className="block sm:inline">
                  {fmt.int(now)} hours today<span className="hidden sm:inline">, </span>
                </span>
                <span className="block sm:inline">{fmt.int(saved)} saved</span>
              </p>
            </div>
            <div className="pr-3 text-right tnum">
              <p className="font-heading text-xl font-bold text-deck-blue">{money(r.costSavings)}</p>
              <p className="text-xs text-deck-ink/60">of {cost}</p>
            </div>
          </li>
        </ul>

        <div className="hidden overflow-x-auto xl:block print:block">
          <table className="w-full table-fixed border-collapse tnum">
            <colgroup>
              <col />
              <col className="w-[84px]" />
              <col className="w-[84px]" />
              <col className="w-[84px]" />
              <col className="w-[98px]" />
              <col className="w-[88px]" />
              <col className="w-[84px]" />
              <col className="w-[94px]" />
              <col className="w-[138px]" />
            </colgroup>
            <thead>
              <tr className="text-xs font-bold">
                <td />
                <th scope="colgroup" colSpan={5} className="px-3 pb-2 pt-4 text-deck-ink">
                  <span className="block border-b border-deck-line pb-1.5 text-center">Today</span>
                </th>
                <th scope="colgroup" colSpan={3} className={"pb-2 pl-3 pr-5 pt-4 text-deck-blue"}>
                  <span className="block border-b border-deck-bright/40 pb-1.5 text-center">With AI</span>
                </th>
              </tr>
              <tr className="border-b border-deck-line">
                <th scope="col" className={cn(TH, "pl-6 text-left")}>
                  Area of work
                </th>
                <th scope="col" className={cn(TH, "px-1.5 text-center")}>
                  Staff
                </th>
                <th scope="col" className={cn(TH, "px-1.5 text-center")}>
                  Time on task
                </th>
                <th scope="col" className={cn(TH, "px-1.5 text-center")}>
                  Cost / hour
                </th>
                <th scope="col" className={TH}>
                  Hours a year
                </th>
                <th scope="col" className={TH}>
                  Cost a year
                </th>
                <th scope="col" className={cn(TH, "px-1.5 text-center")}>
                  Time cut
                </th>
                <th scope="col" className={TH}>
                  Hours saved
                </th>
                <th scope="col" className={cn(TH, "pr-5")}>
                  Saved a year
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((x) => {
                const Icon = AREA_ICON[x.row.id];
                return (
                  <tr key={x.row.id} className="avoid-break border-b border-deck-line even:bg-tile/45">
                    <th scope="row" className="py-3 pl-6 pr-3 text-left font-normal">
                      <span className="flex items-center gap-3.5">
                        <Icon className="h-5 w-5 shrink-0 text-deck-blue" strokeWidth={1.7} aria-hidden />
                        <span className="min-w-0">
                          <span className="block text-sm font-semibold leading-5 text-deck-ink">{x.row.name}</span>
                          <span className="block text-xs leading-4 text-deck-ink/60">{areaDetail(x.row)}</span>
                        </span>
                      </span>
                    </th>
                    <td className={TILE}>
                      <Chip v={x.staff} label={DEPT_NOUN[x.row.dept]} tone={x.staffTone} className={CHIP} compact />
                    </td>
                    <td className={TILE}>
                      <Chip v={x.time} label="time on task" tone={x.timeTone} className={CHIP} compact />
                    </td>
                    <td className={TILE}>
                      <Chip
                        v={`$${x.row.rate.toFixed(2)}`}
                        label="cost per hour"
                        tone={x.rateTone}
                        className={CHIP}
                        compact
                      />
                    </td>
                    <td className={TD}>{fmt.int(x.now)}</td>
                    <td className={cn(TD, "font-semibold text-deck-ink")}>{money(x.cost)}</td>
                    <td className={TILE}>
                      <Chip
                        v={percent(x.row.timeCut)}
                        label="time cut by AI"
                        tone={x.cutTone}
                        className={CHIP}
                        compact
                      />
                    </td>
                    <td className={TD}>{fmt.int(x.saved)}</td>
                    <td className="py-2 pl-3 pr-5">
                      <span className={cn("block rounded-xl px-3 pb-2 pt-1.5 text-right", GLOW)}>
                        <span className="relative font-heading text-base font-bold leading-6 text-deck-ink">
                          {money(x.row.counted)}
                          {x.capped && <Limited />}
                        </span>
                        <Bar
                          value={x.row.counted / max}
                          className="bg-deck-navy"
                          trackClassName="mt-1 h-1 w-full bg-white/80"
                        />
                      </span>
                    </td>
                  </tr>
                );
              })}
              <tr className="avoid-break border-t-2 border-deck-ink/80 bg-deck-sky/50 text-deck-ink">
                <th scope="row" colSpan={4} className="py-4 pl-6 pr-3 text-left text-sm font-semibold">
                  Total a year
                </th>
                <td className="px-3 py-4 text-right text-sm font-semibold">{fmt.int(now)}</td>
                <td className="px-3 py-4 text-right text-sm font-semibold">{cost}</td>
                <td className="px-1.5 py-4 text-center text-sm font-semibold">{share}</td>
                <td className="px-3 py-4 text-right text-sm font-semibold">{fmt.int(saved)}</td>
                <td className="py-4 pl-3 pr-8 text-right font-heading text-xl font-bold leading-6 text-deck-blue">
                  {money(r.costSavings)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <div className="mt-4 space-y-1.5 text-xs leading-relaxed text-deck-ink/60">
        <p className="hidden flex-wrap gap-x-5 gap-y-1 pb-1 xl:flex print:flex">
          {sources.map(([tone, label]) => (
            <span key={tone} className="inline-flex items-center gap-1.5">
              <Swatch tone={tone} /> {label}
            </span>
          ))}
        </p>
        <p>
          Hours a year = staff × {fmt.int(r.hoursYear)} work hours × time on task. Hours saved = hours a year × time cut
          {r.safety < 1 && ` × ${percent(r.safety)}, kept low as a safety margin`}.
        </p>
        <p>
          {rows.some((x) => x.capped) && "† Limited: "}No team is counted as freeing more than {percent(capShare)} of
          its time.
        </p>
        {proof.length > 0 && (
          <p>Already delivered: {proof.map((x) => `${x.row.name} (${PROOF[x.row.id]})`).join("; ")}.</p>
        )}
        {left.length > 0 && (
          <p>Not counted, no staff found: {left.map((x) => `${x.name} (${DEPT_NOUN[x.dept]})`).join(", ")}.</p>
        )}
      </div>
    </div>
  );
}
