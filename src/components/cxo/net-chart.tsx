"use client";
import { useState } from "react";

/**
 * Running net position over 36 months: the one-time cost is paid at the start,
 * value (minus running cost) arrives every month once live. One series, so no legend;
 * the year ends and the payback point are labelled directly. Hover shows any month.
 */
export function NetChart({
  oneTimeCost,
  monthlyNet,
  monthsToLive,
  paybackMonths,
}: {
  oneTimeCost: number;
  monthlyNet: number;
  monthsToLive: number;
  paybackMonths: number | null;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const at = (m: number) => -oneTimeCost + Math.max(0, m - monthsToLive) * monthlyNet;
  const months = Array.from({ length: 37 }, (_, m) => m);
  const vals = months.map(at);
  const min = Math.min(0, ...vals);
  const max = Math.max(0, ...vals);

  const W = 720;
  const H = 250;
  const pad = { l: 12, r: 70, t: 18, b: 34 };
  const x = (m: number) => pad.l + (m / 36) * (W - pad.l - pad.r);
  const y = (v: number) => pad.t + ((max - v) / (max - min || 1)) * (H - pad.t - pad.b);
  const line = months.map((m) => `${m === 0 ? "M" : "L"}${x(m).toFixed(1)},${y(at(m)).toFixed(1)}`).join(" ");
  const area = `${line} L${x(36)},${y(0)} L${x(0)},${y(0)} Z`;
  const showPayback = paybackMonths != null && paybackMonths <= 36;

  return (
    <div className="relative">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="h-auto w-full"
        role="img"
        aria-label={`Running net position over three years: ${money(at(36))} after 36 months`}
        onMouseLeave={() => setHover(null)}
        onMouseMove={(e) => {
          const box = e.currentTarget.getBoundingClientRect();
          const px = ((e.clientX - box.left) / box.width) * W;
          const m = Math.round(((px - pad.l) / (W - pad.l - pad.r)) * 36);
          setHover(m >= 0 && m <= 36 ? m : null);
        }}
      >
        {/* Year gridlines */}
        {[12, 24, 36].map((m) => (
          <line key={m} x1={x(m)} x2={x(m)} y1={pad.t} y2={H - pad.b} className="stroke-line" strokeWidth={1} />
        ))}
        <path d={area} className="fill-accent/15" />
        {/* Zero line: below it the investment is not yet repaid */}
        <line x1={x(0)} x2={x(36)} y1={y(0)} y2={y(0)} className="stroke-ink-muted" strokeWidth={1} strokeDasharray="4 4" />
        <text x={x(36) + 6} y={y(0) + 4} className="fill-ink-muted text-[11px]">$0</text>
        <path d={line} fill="none" className="stroke-good" strokeWidth={2.5} strokeLinejoin="round" />

        {/* Year-end labels */}
        {[12, 24, 36].map((m) => (
          <g key={m}>
            <circle cx={x(m)} cy={y(at(m))} r={4.5} className="fill-good stroke-card" strokeWidth={2} />
            <text x={x(m) + (m === 36 ? 8 : -6)} y={y(at(m)) - 9} textAnchor={m === 36 ? "start" : "end"} className="fill-ink text-[12px] font-bold">
              {money(at(m))}
            </text>
          </g>
        ))}
        {showPayback && (
          <g>
            <circle cx={x(paybackMonths!)} cy={y(0)} r={5} className="fill-card stroke-good" strokeWidth={2.5} />
            <text x={x(paybackMonths!) + 8} y={y(0) + 18} className="fill-ink text-[11px] font-semibold">
              Paid back, month {paybackMonths!.toFixed(1)}
            </text>
          </g>
        )}
        {/* Axis labels */}
        {[0, 12, 24, 36].map((m) => (
          <text key={m} x={x(m)} y={H - 12} textAnchor={m === 0 ? "start" : "middle"} className="fill-ink-muted text-[11px]">
            {m === 0 ? "Start" : `Year ${m / 12}`}
          </text>
        ))}
        {hover != null && (
          <g pointerEvents="none">
            <line x1={x(hover)} x2={x(hover)} y1={pad.t} y2={H - pad.b} className="stroke-ink-muted" strokeWidth={1} />
            <circle cx={x(hover)} cy={y(at(hover))} r={4} className="fill-good stroke-card" strokeWidth={2} />
          </g>
        )}
      </svg>
      {hover != null && (
        <div
          className="pointer-events-none absolute top-0 rounded-btn border border-line bg-card px-2.5 py-1.5 text-xs shadow-sm"
          style={{ left: `${Math.min(80, (x(hover) / W) * 100)}%` }}
        >
          <p className="text-ink-muted">Month {hover}</p>
          <p className="font-semibold tnum text-ink">{money(at(hover))} running total</p>
        </div>
      )}
    </div>
  );
}

function money(v: number) {
  const a = Math.abs(v);
  const sign = v < 0 ? "−" : "";
  if (a >= 1e6) return `${sign}$${(a / 1e6).toFixed(a >= 1e7 ? 1 : 2)}M`;
  if (a >= 1e3) return `${sign}$${Math.round(a / 1e3)}k`;
  return `${sign}$${Math.round(a)}`;
}
