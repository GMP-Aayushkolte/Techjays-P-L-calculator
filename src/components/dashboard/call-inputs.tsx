"use client";
import { Loader2 } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Tip } from "@/components/ui/tooltip";
import { DISCOVERY_FIELDS, SOURCE_LABEL } from "@/lib/fields";
import { fmt } from "@/lib/utils";
import { SourceBadge } from "./source-badge";
import type { SessionApi } from "./use-session";
import { ValueField, badgeFor, conflictsFor, formatValue } from "./value-field";

// The "Call inputs and company facts" sheet.

export function DiscoveryPanel({ api }: { api: SessionApi }) {
  return (
    <section className="card">
      <p className="section-label">Discovery inputs</p>
      <p className="mt-1 text-xs text-ink-muted">From the call. When filled, these replace the matching assumptions.</p>
      <div className="mt-4 space-y-3">
        {DISCOVERY_FIELDS.map((f) => (
          <ValueField key={f.key} api={api} field={f.key} unit={f.unit} label={f.label} withNote />
        ))}
      </div>
    </section>
  );
}

export function FirmographicsPanel({ api }: { api: SessionApi }) {
  const fact = (k: string) => api.data.best.find((b) => b.field_key === k);
  const g6 = fact("growth_6m_pct");
  const g24 = fact("growth_24m_pct");
  const g12 = api.inputs.growth_12m_pct;
  const g12Input = api.data.inputs.find((i) => i.field_key === "growth_12m_pct");
  const g12Badge = badgeFor(g12Input, api.drafts.growth_12m_pct);
  const loading = api.clayPending;

  return (
    <section className="card">
      <p className="section-label">Firmographics</p>
      <div className="mt-4 space-y-3">
        <ValueField api={api} field="total_employees" unit="count" label="Total employees" />
        {loading && api.inputs.locations == null ? (
          <LoadingRow label="Locations" />
        ) : (
          <ValueField api={api} field="locations" unit="count" label="Locations" />
        )}
        {loading && g12 == null ? (
          <LoadingRow label="Growth, 12 months" />
        ) : (
          <ValueField api={api} field="growth_12m_pct" unit="pct" label="Growth, 12 months" />
        )}
      </div>

      <div className="mt-5 border-t border-line pt-4">
        <div className="flex items-end justify-between gap-4">
          <div className="grid flex-1 grid-cols-3 gap-3 text-sm">
            {[
              { k: "growth_6m_pct", label: "6 months", f: g6, v: g6?.value_num },
              { k: "growth_12m_pct", label: "12 months", f: fact("growth_12m_pct"), v: g12 },
              { k: "growth_24m_pct", label: "24 months", f: g24, v: g24?.value_num },
            ].map(({ k, label, f, v }) => {
              const others = conflictsFor(k, api.data.facts, v);
              return (
                <div key={k}>
                  <p className="text-xs text-ink-muted">{label}</p>
                  <Tip
                    content={
                      others.length
                        ? others.map((o) => `${SOURCE_LABEL[o.source]}: ${formatValue(o.value_num, "pct")}`).join(" · ")
                        : null
                    }
                  >
                    <p className="mt-0.5 font-heading text-lg font-bold text-ink tnum">
                      {v == null ? "–" : fmt.pct(v, 2)}
                    </p>
                  </Tip>
                  <SourceBadge kind={k === "growth_12m_pct" ? g12Badge : (f?.source ?? "default")} className="mt-1" />
                </div>
              );
            })}
          </div>
          <GrowthTrend points={[annualise(g24?.value_num, 24), annualise(g12, 12), annualise(g6?.value_num, 6)]} />
        </div>
        <p className="mt-2 text-xs text-ink-muted">
          Headcount growth over each window. The trend line shows them per year, oldest to newest. The 12-month figure
          sets hires planned.
        </p>
      </div>
    </section>
  );
}

function LoadingRow({ label }: { label: string }) {
  return (
    <div className="flex items-center gap-2">
      <span className="flex-1 text-sm text-ink">{label}</span>
      <span className="inline-flex items-center gap-1 text-[11px] text-ink-muted">
        <Loader2 className="h-3 w-3 animate-spin" /> Loading
      </span>
      <Skeleton className="h-9 w-28" />
      <span className="w-14" />
    </div>
  );
}

/** Growth over an N-month window, as a yearly rate, so 6, 12 and 24 months compare like for like. */
function annualise(pct: number | null | undefined, months: number): number | null {
  if (pct == null) return null;
  return (Math.pow(1 + pct / 100, 12 / months) - 1) * 100;
}

/** Tiny trend: 24 → 12 → 6 months (annualised), in the accent colour. */
function GrowthTrend({ points }: { points: (number | null)[] }) {
  const vals = points.filter((p): p is number => p != null);
  if (vals.length < 2) return null;
  const w = 96,
    h = 36,
    pad = 4;
  const min = Math.min(0, ...vals),
    max = Math.max(...vals, 0.01);
  const xs = points.map((_, i) => pad + (i * (w - 2 * pad)) / (points.length - 1));
  const y = (v: number) => h - pad - ((v - min) / (max - min || 1)) * (h - 2 * pad);
  const pts = points
    .map((p, i) => (p == null ? null : `${xs[i]},${y(p)}`))
    .filter(Boolean)
    .join(" ");
  return (
    <svg
      width={w}
      height={h}
      viewBox={`0 0 ${w} ${h}`}
      aria-label="Growth trend: 24, 12 and 6 months"
      className="shrink-0"
    >
      <line x1={pad} x2={w - pad} y1={y(0)} y2={y(0)} stroke="rgb(var(--line))" />
      <polyline
        points={pts}
        fill="none"
        stroke="rgb(var(--ink))"
        strokeWidth={2}
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      {points.map((p, i) =>
        p == null ? null : <circle key={i} cx={xs[i]} cy={y(p)} r={2.5} fill="rgb(var(--ink))" />,
      )}
    </svg>
  );
}
