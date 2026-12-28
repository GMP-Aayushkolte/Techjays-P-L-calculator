"use client";
import { useRef, type MouseEvent } from "react";
import { ArrowRight } from "lucide-react";
import { CountUp, Flash, Pulse } from "@/components/motion/motion";
import { playLiquidLight } from "@/components/motion/liquid-light";
import { Bar } from "@/components/motion/reveal";
import { Button } from "@/components/ui/button";
import { costToday, hoursToday, type CalcResult, type OutputRow } from "@/lib/calculator";
import type { StaffTone } from "@/lib/tones";
import { cn, fmt } from "@/lib/utils";
import { RateChip, StaffChip, TimeChip } from "./area-cells";
import { DEPT_NOUN, areaDetail, money } from "./area-text";

/**
 * The overview: each project with the team, the share of its time on the task, the hours a year that makes, and what they cost today.
 * AI cuts, hours saved and people are in the Calculation view.
 */
export function ReturnOverview({ r, staffTone, onOpen }: { r: CalcResult; staffTone: StaffTone; onOpen: () => void }) {
  const opening = useRef(false);
  // Light runs round the button, then the Calculation view opens (and its figures cascade in).
  const calculate = async (e: MouseEvent<HTMLButtonElement>) => {
    if (opening.current) return;
    opening.current = true;
    await playLiquidLight(e.currentTarget, e.detail ? { x: e.clientX, y: e.clientY } : undefined);
    opening.current = false;
    onOpen();
  };
  const costOf = (row: OutputRow) => costToday(row, r);
  const rows = [...r.rows].sort((a, b) => costOf(b) - costOf(a));
  const total = rows.reduce((a, x) => a + costOf(x), 0);
  const totalHours = rows.reduce((a, x) => a + hoursToday(x, r), 0);
  const max = Math.max(1, ...rows.map(costOf));
  const counted = rows.filter((x) => x.basis !== "missing").length;
  const grid =
    "grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-x-3 gap-y-2 sm:grid-cols-[minmax(0,1fr)_104px_104px_104px_minmax(120px,168px)] sm:gap-x-4 lg:grid-cols-[minmax(0,1fr)_104px_104px_104px_96px_minmax(120px,168px)]";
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
        <span className="hidden text-right lg:block">Hours a year</span>
        <span className="text-right">Cost this represents</span>
      </div>
      <ul className="divide-y divide-line">
        {rows.map((row) => {
          const missing = row.basis === "missing";
          const cost = costOf(row);
          const hours = fmt.int(Math.round(hoursToday(row, r)));
          return (
            <li key={row.id} className={cn(grid, "px-5 py-3 transition-colors even:bg-tile/45 hover:bg-bg/60")}>
              <div className="col-span-3 flex min-w-0 items-center gap-3 sm:col-span-1">
                <span className="w-9 shrink-0 rounded bg-tile px-1.5 py-0.5 text-center text-[10px] font-bold text-ink-muted">
                  {row.id}
                </span>
                <div className="min-w-0">
                  <p className="truncate font-semibold leading-tight text-ink">{row.name}</p>
                  <p className="mt-0.5 truncate text-[11px] leading-tight text-ink-muted">
                    {missing
                      ? row.staffKnown
                        ? `No ${DEPT_NOUN[row.dept]} found: enter a number to include it`
                        : `No ${DEPT_NOUN[row.dept]} count yet: enter one to include it`
                      : areaDetail(row)}
                    {/* Phones have no rate column: the rate rides along here instead. */}
                    {!missing && <span className="sm:hidden"> · ${row.rate.toFixed(2)}/h</span>}
                  </p>
                </div>
              </div>
              <div className="flex justify-start sm:justify-center">
                <StaffChip row={row} tone={staffTone[row.dept]} className="w-[88px]" />
              </div>
              {/* The cost per hour this area's cost uses, and where it comes from. */}
              <div className="hidden text-right tnum sm:block">
                {missing ? <span className="text-ink-muted">–</span> : <RateChip row={row} className="w-[88px]" />}
              </div>
              <div className="flex justify-start sm:justify-center">
                {missing ? <span className="text-ink-muted">–</span> : <TimeChip row={row} className="w-[88px]" />}
              </div>
              {/* Staff × time on the task × work hours a year. */}
              <div className="hidden text-right font-semibold text-ink tnum lg:block">
                {missing ? <span className="font-normal text-ink-muted">–</span> : <Flash value={hours}>{hours}</Flash>}
              </div>
              <div className="text-right">
                {missing ? (
                  <span className="text-ink-muted">–</span>
                ) : (
                  <>
                    <p className="font-heading text-base font-bold tnum text-ink">
                      <Flash value={money(cost)} className="-mx-1 px-1">
                        {money(cost)}
                      </Flash>
                      <span className="ml-1 text-[11px] font-semibold text-ink-muted">/ yr</span>
                    </p>
                    {/* The hours column needs a wide screen: below that, they go here. */}
                    <p className="text-[11px] text-ink-muted tnum lg:hidden">{hours} hours</p>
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
        <p className="ml-auto font-heading text-2xl font-bold tnum text-ink">
          <CountUp value={totalHours} format={(v) => (v == null ? "–" : fmt.int(Math.round(v)))} />
          <span className="ml-1 text-xs font-semibold text-ink-muted">hours a year</span>
        </p>
        <p className="font-heading text-2xl font-bold tnum text-accent-ink">
          <Pulse value={total}>
            <CountUp value={total} format={(v) => (v == null ? "–" : money(v))} />
          </Pulse>
          <span className="ml-1 text-xs font-semibold text-ink-muted">a year</span>
        </p>
        <Button onClick={calculate} className="group w-full sm:w-auto">
          Calculate
          <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
        </Button>
      </div>
    </section>
  );
}
