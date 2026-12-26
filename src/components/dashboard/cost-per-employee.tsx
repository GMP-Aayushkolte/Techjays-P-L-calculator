"use client";
import type { ReactNode } from "react";
import { DEFAULT_SETTINGS, type CalcResult } from "@/lib/calculator";
import { rateLabel, teamRates } from "@/lib/regions";
import { fmt } from "@/lib/utils";
import { Chip, useEdits } from "./chip";
import { StepCard } from "./step-card";

function Op({ children }: { children: ReactNode }) {
  return <span className="w-3 text-center text-sm font-semibold text-ink-muted">{children}</span>;
}

export function CostPerEmployeeStep({ r }: { r: CalcResult }) {
  const e = useEdits();
  const bls = r.rateFrom !== "people" && Math.abs(r.costPerHour - DEFAULT_SETTINGS.cost_per_hour) < 0.005;
  return (
    <StepCard title="How cost per employee is calculated">
      <div className="flex flex-wrap items-center gap-x-1.5 gap-y-2">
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
      </div>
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
    </StepCard>
  );
}
