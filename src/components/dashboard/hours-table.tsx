"use client";
import { CountUp, Flash, Pulse } from "@/components/motion/motion";
import { Bar } from "@/components/motion/reveal";
import { costToday, hoursToday, type CalcResult } from "@/lib/calculator";
import type { StaffTone } from "@/lib/tones";
import { fmt } from "@/lib/utils";
import { RATE_FROM, RateChip, StaffChip, TimeChip } from "./area-cells";
import { DEPT_NOUN, PROOF, areaDetail, money, percent } from "./area-text";
import { Chip, useEdits } from "./chip";
import { StepCard } from "./step-card";

/** With a no-break space, so the unit never drops to its own line. */
const hours = (v: number) => `${fmt.int(v)}\u00a0h`;

/**
 * How the cost savings are worked out: every area in one aligned table, editable number by number. Used by the
 * Calculation view, the prospect's link and the CXO summary.
 */
export function HoursTable({ r, staffTone }: { r: CalcResult; staffTone: StaffTone }) {
  const e = useEdits();
  const readOnly = !e.ed || e.ed.readOnly;
  const rows = [...r.rows].sort((a, b) => b.counted - a.counted);
  const live = rows.filter((x) => x.basis !== "missing");
  const totalToday = live.reduce((a, x) => a + hoursToday(x, r), 0);
  const totalHours = live.reduce((a, x) => a + x.hoursSaved * x.capFactor, 0);
  const totalCost = live.reduce((a, x) => a + costToday(x, r), 0);
  const maxCounted = Math.max(1, ...live.map((x) => x.counted));
  const cell = "w-[84px]";
  return (
    <StepCard
      title="Hours saved by AI, area by area"
      sub={`Hours saved = hours today × AI time cut${r.safety < 1 ? " × safety cut" : ""}.${readOnly ? "" : e.ed?.client ? " Click a number under Staff in team or Time on task, or a cost per hour, to change it." : " Click any coloured number to change it."}`}
    >
      <div className="flex flex-wrap items-center gap-x-1.5 gap-y-2 rounded-lg border border-line bg-bg px-3 py-2.5 text-xs text-ink-muted">
        <span className="mr-1 font-semibold text-ink">Same for every row</span>
        <Chip
          v={`${fmt.int(r.hoursYear)} h`}
          label="work hours a year"
          tone={e.tone("work_hours_year")}
          edit={e.setting("work_hours_year", r.hoursYear, "num")}
        />
        {/* Only on links shared before the safety cut was retired. */}
        {r.safety < 1 && <Chip v={r.safety} label="safety cut" tone={e.tone("safety_cut")} />}
        <span className="ml-1">
          Hours today = staff × {fmt.int(r.hoursYear)} h × time on task · Current spend = hours today × cost per hour ·
          Saved a year = hours saved × cost per hour
          {r.mixedRates ? " (each team's own rate)" : ` ($${r.costPerHour.toFixed(2)})`}
        </span>
      </div>
      <div className="-mx-5 overflow-x-auto">
        <table className="calc-table w-full min-w-[980px] text-sm print:min-w-0">
          <thead>
            <tr className="border-b border-line text-left font-mono text-[10.5px] font-medium uppercase tracking-[0.14em] text-ink-muted">
              <th className="py-2 pl-5 pr-3">Area</th>
              <th className="px-2 py-2 text-center">Staff in team</th>
              <th className="px-2 py-2 text-center">Time on task</th>
              <th className="px-3 py-2 text-right">Hours today</th>
              <th className="px-3 py-2 text-right">Current spend</th>
              <th className="px-2 py-2 text-center">AI time cut</th>
              <th className="px-3 py-2 text-right">Hours saved</th>
              <th className="py-2 pl-3 pr-5 text-right">Saved a year</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const staff = <StaffChip row={row} tone={staffTone[row.dept]} className={cell} />;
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
                        <p className="font-semibold leading-tight text-ink">{row.name}</p>
                        <p className="mt-0.5 text-[11px] leading-tight text-ink-muted">{areaDetail(row)}</p>
                        {PROOF[row.id] && (
                          <p className="text-[11px] leading-tight text-ink-muted">Proof: {PROOF[row.id]}</p>
                        )}
                      </div>
                    </div>
                  </td>
                  {row.basis === "missing" ? (
                    <>
                      <td className="px-2 py-2.5 text-center">{staff}</td>
                      <td colSpan={6} className="py-2.5 pl-2 pr-5 text-xs text-ink-muted">
                        {readOnly
                          ? `No ${DEPT_NOUN[row.dept]} counted: not part of the savings.`
                          : row.staffKnown
                            ? `No ${DEPT_NOUN[row.dept]} found in the company data (0): enter a number if they have some.`
                            : `No ${DEPT_NOUN[row.dept]} count yet: enter it to include this area.`}
                      </td>
                    </>
                  ) : (
                    <>
                      <td className="px-2 py-2.5 text-center">{staff}</td>
                      <td className="px-2 py-2.5 text-center">
                        <TimeChip row={row} className={cell} />
                      </td>
                      {/* What the task takes the team a year today, before AI. */}
                      <td className="px-3 py-2.5 text-right tnum text-ink">
                        <Flash value={hours(hoursToday(row, r))} className="px-1 -mx-1">
                          {hours(hoursToday(row, r))}
                        </Flash>
                      </td>
                      {/* Current spend on this work, before AI: hours on the task × the team's cost per hour. */}
                      <td className="px-3 py-2.5 text-right tnum text-ink">
                        <Flash value={money(costToday(row, r))} className="px-1 -mx-1">
                          <span className="font-semibold">{money(costToday(row, r))}</span>
                        </Flash>
                        {e.ed?.client ? (
                          <span className="mt-1 flex flex-col items-end">
                            <RateChip row={row} />
                          </span>
                        ) : (
                          <p className="text-[10px] leading-tight text-ink-muted">
                            at ${row.rate.toFixed(2)}/h ·{" "}
                            {readOnly && row.rateFrom === "set" ? "set by Techjays" : RATE_FROM[row.rateFrom]}
                          </p>
                        )}
                      </td>
                      <td className="px-2 py-2.5 text-center">
                        <Chip
                          v={percent(row.timeCut)}
                          label="time cut by AI"
                          tone={e.tone(row.cut)}
                          edit={e.setting(row.cut, row.timeCut, "pct")}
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
                            <Flash value={money(row.counted)} className="px-1 -mx-1">
                              {money(row.counted)}
                            </Flash>
                            <span className="ml-1 font-sans text-[10px] font-medium text-ink-muted">/ yr</span>
                          </p>
                          {/* Share of the biggest area: glides to its new length after every edit. */}
                          <Bar value={row.counted / maxCounted} trackClassName="mt-1 h-1 w-full" />
                          {/* Not when both round to the same figure: "$18k, capped from $18k". */}
                          {money(row.counted) !== money(row.savedPerYear) && (
                            <p className="text-[11px] text-orange-600">capped from {money(row.savedPerYear)}</p>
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
              <td className="px-3 py-3 text-right font-semibold tnum text-ink">{hours(totalToday)}</td>
              <td className="px-3 py-3 text-right font-semibold tnum text-ink">{money(totalCost)}</td>
              <td />
              <td className="px-3 py-3 text-right font-semibold tnum text-ink">{hours(totalHours)}</td>
              <td className="py-3 pl-3 pr-5 text-right font-heading text-lg font-bold tnum text-accent-ink">
                <Pulse value={r.costSavings}>
                  <CountUp value={r.costSavings} format={(v) => (v == null ? "–" : money(v))} />
                </Pulse>
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </StepCard>
  );
}
