"use client";
import { useContext, type ReactNode } from "react";
import { DEPT_NOUN, PROOF, areaDetail, money, percent } from "@/components/dashboard/area-text";
import { EditContext } from "@/components/dashboard/chip";
import { Bar } from "@/components/motion/reveal";
import { SETTING_KIND, costToday, deptRateKey, hoursToday, type CalcResult, type OutputRow } from "@/lib/calculator";
import type { StaffTone } from "@/lib/tones";
import { cn, fmt } from "@/lib/utils";
import { AREA_ICON } from "./area-story";

type Mark = "estimate" | "yours" | null;

const MARK = {
  estimate: { dot: "bg-[#E3A03C]", text: "Our estimate, to confirm with you" },
  yours: { dot: "bg-deck-bright", text: "Changed by you" },
};

function Dot({ mark }: { mark: Exclude<Mark, null> }) {
  return <span className={cn("inline-block h-1.5 w-1.5 shrink-0 rounded-full", MARK[mark].dot)} aria-hidden />;
}

/** A number, with a dot in front when the reader should know where it came from. Digits stay aligned either way. */
function Num({ mark, children }: { mark?: Mark; children: ReactNode }) {
  return (
    <span className="relative whitespace-nowrap">
      {mark && (
        <>
          <span className="absolute -left-3 top-1/2 flex -translate-y-1/2">
            <Dot mark={mark} />
          </span>
          <span className="sr-only">{MARK[mark].text}: </span>
        </>
      )}
      {children}
    </span>
  );
}

/** Points to the note on the most a team can free. Hangs outside the number, so amounts stay aligned. */
function Limited() {
  return <sup className="absolute -right-2 top-0.5 text-[10px] font-semibold">†</sup>;
}

const TH = "whitespace-nowrap px-3 pb-3 pt-1 text-right text-xs font-medium text-deck-ink/60";
const TD = "px-3 py-3 text-right text-sm text-deck-ink/80";
/** The "With AI" half sits on its own tint, so the page reads as before and after. */
const AI = "bg-deck-sky/60";

/**
 * The Calculation view's figures for the CXO summary: the same areas and numbers, laid out to be read, not edited.
 * Today on the left, with AI on the right, one total at the bottom.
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
  const setting = (key: OutputRow["share"] | OutputRow["cut"]): Mark =>
    yours?.has(key) ? "yours" : SETTING_KIND[key] === "assumption" && !changed.includes(key) ? "estimate" : null;

  const rows = r.rows
    .filter((x) => x.basis !== "missing")
    .sort((a, b) => b.counted - a.counted)
    .map((row) => {
      const call = row.basis === "discovery";
      return {
        row,
        staff: call ? `${fmt.int(row.estimates)} quotes` : fmt.int(row.staff),
        staffMark: (yours?.has(call ? "estimates_per_year" : row.dept) || staffTone[row.dept] === "yours"
          ? "yours"
          : null) as Mark,
        time: call ? `${fmt.int(row.minutes)} min` : percent(row.timeShare),
        timeMark: call ? ((yours?.has("minutes_per_estimate") ? "yours" : null) as Mark) : setting(row.share),
        rateMark: (yours?.has(deptRateKey(row.dept)) ? "yours" : null) as Mark,
        cutMark: setting(row.cut),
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
  const marks = (["estimate", "yours"] as const).filter((m) =>
    rows.some((x) => [x.staffMark, x.timeMark, x.rateMark, x.cutMark].includes(m)),
  );
  const proof = rows.filter((x) => PROOF[x.row.id]);
  const left = r.rows.filter((x) => x.basis === "missing");

  return (
    <div className="mt-5">
      <div className="overflow-hidden rounded-[22px] border border-deck-line bg-white shadow-[0_10px_40px_rgb(60_70_160/0.06)]">
        {/* Phones, tablets and small windows: one line per area. */}
        <ul className="divide-y divide-deck-line min-[1180px]:hidden print:hidden">
          {rows.map(({ row, now, saved, cost, capped }) => (
            <li key={row.id} className="flex items-start justify-between gap-4 px-4 py-3.5">
              <div className="min-w-0">
                <p className="text-sm font-semibold leading-snug text-deck-ink">{row.name}</p>
                <p className="mt-1 text-xs text-deck-ink/60 tnum">
                  {fmt.int(now)} hours today, {fmt.int(saved)} saved
                </p>
              </div>
              <div className="shrink-0 text-right tnum">
                <p className="relative text-base font-bold leading-snug text-deck-blue">
                  {money(row.counted)}
                  {capped && <Limited />}
                </p>
                <p className="mt-0.5 text-xs text-deck-ink/60">of {money(cost)}</p>
              </div>
            </li>
          ))}
          <li className="flex items-center justify-between gap-4 bg-deck-navy px-4 py-4 text-white">
            <div>
              <p className="text-sm font-semibold">Total a year</p>
              <p className="mt-0.5 text-xs text-white/70 tnum">
                {fmt.int(now)} hours today, {fmt.int(saved)} saved
              </p>
            </div>
            <div className="text-right tnum">
              <p className="text-xl font-bold">{money(r.costSavings)}</p>
              <p className="text-xs text-white/70">of {cost}</p>
            </div>
          </li>
        </ul>

        <div className="hidden overflow-x-auto min-[1180px]:block print:block">
          <table className="w-full table-fixed border-collapse tnum">
            <colgroup>
              <col />
              <col className="w-[72px]" />
              <col className="w-[104px]" />
              <col className="w-[88px]" />
              <col className="w-[92px]" />
              <col className="w-[92px]" />
              <col className="w-[88px]" />
              <col className="w-[96px]" />
              <col className="w-[112px] xl:w-[148px] print:w-[148px]" />
            </colgroup>
            <thead>
              <tr className="text-xs font-bold">
                <td />
                <th scope="colgroup" colSpan={5} className="px-3 pb-2 pt-4 text-deck-ink">
                  <span className="block border-b border-deck-line pb-1.5 text-center">Today</span>
                </th>
                <th scope="colgroup" colSpan={3} className={cn("pb-2 pl-3 pr-6 pt-4 text-deck-blue", AI)}>
                  <span className="block border-b border-deck-bright/40 pb-1.5 text-center">With AI</span>
                </th>
              </tr>
              <tr className="border-b border-deck-line">
                <th scope="col" className={cn(TH, "pl-6 text-left")}>
                  Area of work
                </th>
                <th scope="col" className={TH}>
                  Staff
                </th>
                <th scope="col" className={TH}>
                  Time on task
                </th>
                <th scope="col" className={TH}>
                  Cost / hour
                </th>
                <th scope="col" className={TH}>
                  Hours a year
                </th>
                <th scope="col" className={TH}>
                  Cost a year
                </th>
                <th scope="col" className={cn(TH, AI)}>
                  Time cut
                </th>
                <th scope="col" className={cn(TH, AI)}>
                  Hours saved
                </th>
                <th scope="col" className={cn(TH, AI, "pr-6")}>
                  Saved a year
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((x) => {
                const Icon = AREA_ICON[x.row.id];
                return (
                  <tr key={x.row.id} className="avoid-break border-b border-deck-line">
                    <th scope="row" className="py-3 pl-6 pr-3 text-left font-normal">
                      <span className="flex items-center gap-3.5">
                        <Icon className="h-5 w-5 shrink-0 text-deck-blue" strokeWidth={1.7} aria-hidden />
                        <span className="min-w-0">
                          <span className="block text-sm font-semibold leading-5 text-deck-ink">{x.row.name}</span>
                          <span className="block text-xs leading-4 text-deck-ink/60">{areaDetail(x.row)}</span>
                        </span>
                      </span>
                    </th>
                    <td className={TD}>
                      <Num mark={x.staffMark}>{x.staff}</Num>
                    </td>
                    <td className={TD}>
                      <Num mark={x.timeMark}>{x.time}</Num>
                    </td>
                    <td className={TD}>
                      <Num mark={x.rateMark}>${x.row.rate.toFixed(2)}</Num>
                    </td>
                    <td className={TD}>{fmt.int(x.now)}</td>
                    <td className={cn(TD, "font-semibold text-deck-ink")}>{money(x.cost)}</td>
                    <td className={cn(TD, AI)}>
                      <Num mark={x.cutMark}>{percent(x.row.timeCut)}</Num>
                    </td>
                    <td className={cn(TD, AI)}>{fmt.int(x.saved)}</td>
                    <td className={cn(TD, AI, "pr-6")}>
                      <span className="flex items-center justify-end gap-3">
                        <Bar
                          value={x.row.counted / max}
                          className="bg-deck-bright"
                          trackClassName="hidden h-1 w-12 shrink-0 bg-deck-lilac xl:block print:block"
                        />
                        <span className="relative w-[58px] text-[15px] font-bold text-deck-blue">
                          {money(x.row.counted)}
                          {x.capped && <Limited />}
                        </span>
                      </span>
                    </td>
                  </tr>
                );
              })}
              <tr className="avoid-break bg-deck-navy text-white">
                <th scope="row" colSpan={4} className="py-4 pl-6 pr-3 text-left text-sm font-semibold">
                  Total a year
                </th>
                <td className="px-3 py-4 text-right text-sm font-semibold">{fmt.int(now)}</td>
                <td className="px-3 py-4 text-right text-sm font-semibold">{cost}</td>
                <td className="px-3 py-4 text-right text-sm font-semibold">{share}</td>
                <td className="px-3 py-4 text-right text-sm font-semibold">{fmt.int(saved)}</td>
                <td className="py-4 pl-3 pr-6 text-right text-xl font-bold leading-6">{money(r.costSavings)}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <div className="mt-4 space-y-1.5 text-xs leading-relaxed text-deck-ink/60">
        {marks.length > 0 && (
          <p className="hidden flex-wrap gap-x-5 gap-y-1 min-[1180px]:flex print:flex">
            {marks.map((m) => (
              <span key={m} className="inline-flex items-center gap-2">
                <Dot mark={m} /> {MARK[m].text}
              </span>
            ))}
          </p>
        )}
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
