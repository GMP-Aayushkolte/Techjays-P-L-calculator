"use client";
import { useEffect, useMemo, useState } from "react";
import { ChevronDown, Globe2, Sparkles } from "lucide-react";
import { deptRateKey, rateForDept } from "@/lib/calculator";
import { DEPARTMENTS, type DeptKey } from "@/lib/fields";
import { REGIONS, regionForRate, regionHint, type RegionHint } from "@/lib/regions";
import { cn } from "@/lib/utils";
import type { PeoplePage } from "@/app/api/sessions/[id]/people/route";
import type { SessionApi } from "./use-session";

const selectClass =
  "h-9 rounded-btn border border-line bg-card px-2.5 text-sm font-medium text-ink outline-none focus:border-accent disabled:opacity-60";

/** Sample countries for the local preview, so the suggestions can be seen without a lookup. */
const PREVIEW_COUNTRIES: PeoplePage["countries"] = {
  dept_finance: { India: 21, "United States": 4 },
  dept_customer_service: { Philippines: 14, "United States": 3 },
};

/**
 * Where the company's staff work, which sets the cost per hour. United States (the BLS rate) is the default;
 * picking another region sets this calculator's rate, and every figure, the CXO summary included, follows.
 * A team that works somewhere else (e.g. Finance in India) can have its own region; the people data suggests one
 * when the providers gave countries.
 */
export function RegionSelect({ api, preview }: { api: SessionApi; preview?: boolean }) {
  const rate = api.settings.cost_per_hour;
  const region = regionForRate(rate);
  const countries = useCountries(api.data.session.id, preview, api.staffStamp);

  // Teams the overview counts: a department with staff in at least one area.
  const teams = useMemo(() => {
    const keys = new Set(
      api.result.rows.filter((x) => x.inPitch && x.kind === "hours" && x.staff > 0).map((x) => x.dept),
    );
    return DEPARTMENTS.filter((d) => keys.has(d.key));
  }, [api.result.rows]);
  const own = teams.filter((d) => api.meta.overrides[deptRateKey(d.key)] != null);
  const hints = teams
    .map((d) => ({ dept: d.key, hint: regionHint(countries?.[d.key]) }))
    .filter((h): h is { dept: DeptKey; hint: RegionHint } => {
      if (!h.hint) return false;
      return Math.abs(h.hint.region.rate - rateForDept(api.settings, h.dept)) >= 0.005;
    });
  const [open, setOpen] = useState(false);
  const shown = open || own.length > 0;

  return (
    <div data-tour="region" className="rounded-card border border-line bg-card text-sm">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 px-4 py-2.5">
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
          className={selectClass}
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
        {teams.length > 0 && (
          <button
            type="button"
            onClick={() => setOpen(!shown)}
            aria-expanded={shown}
            aria-controls="team-regions"
            className="ml-auto inline-flex items-center gap-1 text-xs font-semibold text-accent-ink hover:underline"
          >
            {own.length
              ? `${own.length} team${own.length === 1 ? "" : "s"} in another region`
              : "Team in another region?"}
            {hints.length > 0 && !own.length && (
              <span className="rounded-full bg-accent/10 px-1.5 py-0.5 text-[10px] font-bold">
                {hints.length} suggested
              </span>
            )}
            <ChevronDown className={cn("h-3.5 w-3.5 transition-transform", shown && "rotate-180")} />
          </button>
        )}
      </div>

      {shown && teams.length > 0 && (
        <div id="team-regions" className="border-t border-line px-4 py-3">
          <p className="mb-2.5 text-xs text-ink-muted">
            Choose a region for a team that works somewhere else, e.g. Finance in India. Only that team&apos;s cost
            today and savings change; hours saved stay the same.
          </p>
          <ul className="grid gap-x-6 gap-y-2 md:grid-cols-2">
            {teams.map((d) => {
              const set = api.meta.overrides[deptRateKey(d.key)];
              const teamRegion = set != null ? regionForRate(set) : null;
              const hint = hints.find((h) => h.dept === d.key)?.hint;
              return (
                <li key={d.key} className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                  <label htmlFor={`region-${d.key}`} className="w-40 shrink-0 font-medium text-ink">
                    {d.label}
                  </label>
                  <select
                    id={`region-${d.key}`}
                    value={set == null ? "same" : (teamRegion?.key ?? "custom")}
                    disabled={api.saving}
                    onChange={(e) => {
                      const next = REGIONS.find((r) => r.key === e.target.value);
                      api.setSetting(deptRateKey(d.key), next ? next.rate : null);
                    }}
                    className={cn(selectClass, "h-8 text-xs")}
                  >
                    <option value="same">Same as company</option>
                    {REGIONS.map((r) => (
                      <option key={r.key} value={r.key}>
                        {r.label}
                      </option>
                    ))}
                    {set != null && !teamRegion && <option value="custom">Rate entered by hand</option>}
                  </select>
                  <span className="text-xs text-ink-muted tnum">
                    ${rateForDept(api.settings, d.key).toFixed(2)} an hour
                    {teamRegion?.estimate ? " · estimate" : ""}
                  </span>
                  {hint && (
                    <button
                      type="button"
                      disabled={api.saving}
                      onClick={() => api.setSetting(deptRateKey(d.key), hint.region.rate)}
                      className="inline-flex items-center gap-1 rounded-full bg-accent/10 px-2 py-0.5 text-[11px] font-semibold text-accent-ink hover:bg-accent/15"
                      title="From the countries in the people data"
                    >
                      <Sparkles className="h-3 w-3" />
                      {hint.inRegion} of {hint.known} people in {hint.region.label}: use it
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}

/** Each department's people by country, from the latest staff count (empty when no source gave countries). */
function useCountries(sessionId: string, preview: boolean | undefined, stamp: unknown) {
  const [countries, setCountries] = useState<PeoplePage["countries"] | null>(preview ? PREVIEW_COUNTRIES : null);
  useEffect(() => {
    if (preview) return;
    let live = true;
    fetch(`/api/sessions/${sessionId}/people?limit=1`, { cache: "no-store" })
      .then((r) => (r.ok ? (r.json() as Promise<PeoplePage>) : null))
      .then((p) => live && setCountries(p?.countries ?? null))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [sessionId, preview, stamp]);
  return countries;
}
