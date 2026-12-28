"use client";
import { Flash } from "@/components/motion/motion";
import { deptRateKey, type OutputRow } from "@/lib/calculator";
import type { Tone } from "@/lib/tones";
import { fmt } from "@/lib/utils";
import { DEPT_NOUN, SHARE_NOUN, percent } from "./area-text";
import { Chip, useEdits } from "./chip";

// The numbers of one area that both the overview and the Calculation table let people change.

/** Staff in the team, or estimates a year when the call gave them. `tone`: where the staff count came from. */
export function StaffChip({ row, tone = "missing", className }: { row: OutputRow; tone?: Tone; className: string }) {
  const e = useEdits();
  return row.basis === "discovery" ? (
    <Chip
      v={fmt.int(row.estimates)}
      label="estimates a year"
      tone={e.typed("estimates_per_year")}
      edit={e.input("estimates_per_year", row.estimates)}
      className={className}
      compact
    />
  ) : (
    <Chip
      v={row.staff ? fmt.int(row.staff) : "–"}
      label={DEPT_NOUN[row.dept]}
      tone={tone}
      edit={e.input(row.dept, row.staff || null)}
      className={className}
      compact
    />
  );
}

/** Share of the team's time spent on the task, or minutes per estimate when the call gave them. */
export function TimeChip({ row, className }: { row: OutputRow; className: string }) {
  const e = useEdits();
  return row.basis === "discovery" ? (
    <Chip
      v={`${fmt.int(row.minutes)} min`}
      label="per estimate"
      tone={e.typed("minutes_per_estimate")}
      edit={e.input("minutes_per_estimate", row.minutes)}
      className={className}
      compact
    />
  ) : (
    <Chip
      v={percent(row.timeShare)}
      label={SHARE_NOUN[row.id]}
      tone={e.tone(row.share)}
      edit={e.setting(row.share, row.timeShare, "pct")}
      className={className}
      compact
    />
  );
}

/** Where a row's cost per hour came from, in a word or two. */
export const RATE_FROM: Record<OutputRow["rateFrom"], string> = {
  default: "US average",
  people: "employee locations",
  set: "set by the AE",
};

/**
 * A team's cost per hour as a chip the AE can click and change. The new rate is stored for the team
 * (`rate:<dept>`), so every area of that team uses it; clearing it goes back to the rate from where the
 * team's employees work (or the company rate). Under it: where the rate comes from.
 */
export function RateChip({ row, className }: { row: OutputRow; className?: string }) {
  const { ed } = useEdits();
  const key = deptRateKey(row.dept);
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
          label={`Cost per hour for ${DEPT_NOUN[row.dept]}`}
          tone={tone}
          edit={
            ed && (ed.canEdit?.(key) ?? true)
              ? { value: row.rate, kind: "usd", onSave: (v) => ed.setSetting(key, v) }
              : undefined
          }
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
