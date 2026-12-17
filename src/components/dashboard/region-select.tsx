"use client";
import { Globe2 } from "lucide-react";
import { REGIONS, regionForRate } from "@/lib/regions";
import type { SessionApi } from "./use-session";

/**
 * Where the company's staff work, which sets the cost per hour. United States (the BLS rate) is the default;
 * picking another region sets this calculator's rate, and every figure, the CXO summary included, follows.
 */
export function RegionSelect({ api }: { api: SessionApi }) {
  const rate = api.settings.cost_per_hour;
  const region = regionForRate(rate);
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-card border border-line bg-card px-4 py-2.5 text-sm">
      <label htmlFor="region" className="flex items-center gap-2 font-semibold text-ink">
        <Globe2 className="h-4 w-4 text-accent-ink" /> Where the staff work
      </label>
      <select
        id="region"
        value={region?.key ?? "custom"}
        disabled={api.saving}
        onChange={(e) => {
          const next = REGIONS.find((r) => r.key === e.target.value);
          if (next) api.setSetting("cost_per_hour", next.key === "us" ? null : next.rate);
        }}
        className="h-9 rounded-btn border border-line bg-card px-2.5 text-sm font-medium text-ink outline-none focus:border-accent"
      >
        {REGIONS.map((r) => (
          <option key={r.key} value={r.key}>
            {r.label}
          </option>
        ))}
        {!region && <option value="custom">Rate entered by hand</option>}
      </select>
      <span className="text-ink-muted">
        <strong className="font-semibold text-ink tnum">${rate.toFixed(2)}</strong> an hour with benefits ·{" "}
        {region
          ? `${region.source}${region.estimate ? " · estimate, confirm on the call" : ""}`
          : "entered for this company"}
      </span>
    </div>
  );
}
