"use client";
import { useMemo, useState } from "react";
import { ChevronDown, Globe2, Users } from "lucide-react";
import { companyRate, deptRate, deptRateKey } from "@/lib/calculator";
import { DEPARTMENTS } from "@/lib/fields";
import {
  MIN_TEAM_PEOPLE,
  REGIONS,
  blendRate,
  blendText,
  companyBlend,
  companyCountries,
  regionForCountry,
  regionForRate,
} from "@/lib/regions";
import { cn } from "@/lib/utils";
import type { SessionApi } from "./use-session";

const selectClass =
  "h-9 rounded-btn border border-line bg-card px-2.5 text-sm font-medium text-ink outline-none focus:border-accent disabled:opacity-60";

/**
 * Where the company's staff work, which sets the cost per hour. When the people data has each employee's country,
 * the rates come from it on their own: the company's from everyone, and each team's from its own people. The AE
 * can pick a region instead, for the company or any team; that choice always wins. Without country data the
 * company uses the US (BLS) rate.
 */
export function RegionSelect({ api }: { api: SessionApi }) {
  const { overrides } = api.meta;
  const company = companyRate(api.settings);
  const region = regionForRate(company.rate);
  const coBlend = api.mix ? companyBlend(api.mix) : null;

  // Teams the overview counts: a department with staff in at least one area.
  const teams = useMemo(() => {
    const keys = new Set(
      api.result.rows.filter((x) => x.inPitch && x.kind === "hours" && x.staff > 0).map((x) => x.dept),
    );
    return DEPARTMENTS.filter((d) => keys.has(d.key));
  }, [api.result.rows]);
  // Teams whose own employees set their rate (not the ones on the company rate, blended or not).
  const fromPeople = teams.filter(
    (d) => overrides[deptRateKey(d.key)] == null && !!api.mix && !!blendRate(api.mix.countries[d.key], MIN_TEAM_PEOPLE),
  ).length;
  const own = teams.filter((d) => (overrides[deptRateKey(d.key)] ?? -1) >= 0).length;
  const [open, setOpen] = useState<boolean | null>(null);
  const shown = open ?? (fromPeople > 0 || own > 0);
  const byCountry = api.mix
    ? Object.entries(companyCountries(api.mix))
        .filter(([, n]) => n > 0)
        .map(([country, n]) => ({ country, n, region: regionForCountry(country) }))
        .sort((a, b) => b.n - a.n)
    : [];

  const companyValue = "cost_per_hour" in overrides ? (region?.key ?? "custom") : coBlend ? "people" : "us";

  return (
    <div data-tour="region" className="rounded-card border border-line bg-card text-sm">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 px-4 py-2.5">
        <label htmlFor="region" className="flex items-center gap-2 font-semibold text-ink">
          <Globe2 className="h-4 w-4 text-accent-ink" /> Where the staff work
        </label>
        <select
          id="region"
          value={companyValue}
          disabled={api.saving}
          onChange={(e) => {
            const v = e.target.value;
            if (v === "people") return api.setSetting("cost_per_hour", null);
            const next = REGIONS.find((r) => r.key === v);
            // With employee locations known, the US is a choice too, so it is stored.
            if (next) api.setSetting("cost_per_hour", next.key === "us" && !coBlend ? null : next.rate);
          }}
          className={selectClass}
        >
          {coBlend && <option value="people">Where the employees work</option>}
          {REGIONS.map((r) => (
            <option key={r.key} value={r.key}>
              {r.label}
            </option>
          ))}
          {companyValue === "custom" && <option value="custom">Rate entered by hand</option>}
        </select>
        <span className="text-ink-muted">
          <strong className="font-semibold text-ink tnum">${company.rate.toFixed(2)}</strong> an hour with benefits ·{" "}
          {company.from === "people" && coBlend
            ? `blended from ${coBlend.known.toLocaleString("en-US")} employees' locations (${blendText(coBlend)}) · regional estimates`
            : region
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
            {fromPeople || own ? "Rate per team" : "Team in another region?"}
            {fromPeople > 0 && (
              <span className="rounded-full bg-accent/10 px-1.5 py-0.5 text-[10px] font-bold">
                {fromPeople} from employee locations
              </span>
            )}
            <ChevronDown className={cn("h-3.5 w-3.5 transition-transform", shown && "rotate-180")} />
          </button>
        )}
      </div>

      {shown && teams.length > 0 && (
        <div id="team-regions" className="border-t border-line px-4 py-3">
          <p className="mb-2.5 text-xs text-ink-muted">
            Each team&apos;s cost per hour is the average of its employees&apos; country rates, weighted by how many
            work in each country; a team with no known countries uses the company rate. Pick a region to change it; only
            that team&apos;s cost today and savings change, hours saved stay the same.
          </p>
          {byCountry.length > 0 && <CountryTable rows={byCountry} blendRate={coBlend?.rate ?? null} />}
          <ul className="grid gap-x-6 gap-y-2.5 md:grid-cols-2">
            {teams.map((d) => {
              const key = deptRateKey(d.key);
              const set = overrides[key];
              const blend = api.mix ? blendRate(api.mix.countries[d.key], MIN_TEAM_PEOPLE) : null;
              const now = deptRate(api.settings, d.key);
              const teamRegion = set != null && set >= 0 ? regionForRate(set) : null;
              const value =
                set == null ? (blend ? "people" : "same") : set < 0 ? "same" : (teamRegion?.key ?? "custom");
              return (
                <li key={d.key} className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                  <label htmlFor={`region-${d.key}`} className="w-40 shrink-0 font-medium text-ink">
                    {d.label}
                  </label>
                  <select
                    id={`region-${d.key}`}
                    value={value}
                    disabled={api.saving}
                    onChange={(e) => {
                      const v = e.target.value;
                      if (v === "people") return api.setSetting(key, null);
                      // "Same as company" is stored only when it differs from what the employees' locations say.
                      if (v === "same") return api.setSetting(key, blend ? -1 : null);
                      const next = REGIONS.find((r) => r.key === v);
                      if (next) api.setSetting(key, next.rate);
                    }}
                    className={cn(selectClass, "h-8 text-xs")}
                  >
                    {blend && <option value="people">Where its employees work</option>}
                    <option value="same">Same as company</option>
                    {REGIONS.map((r) => (
                      <option key={r.key} value={r.key}>
                        {r.label}
                      </option>
                    ))}
                    {value === "custom" && <option value="custom">Rate entered by hand</option>}
                  </select>
                  <span className="text-xs text-ink-muted tnum">
                    <strong className="font-semibold text-ink">${now.rate.toFixed(2)}</strong> an hour
                    {teamRegion?.estimate ? " · estimate" : ""}
                  </span>
                  {blend && (
                    <span
                      className={cn(
                        "flex w-full items-center gap-1 text-[11px] text-ink-muted",
                        now.from !== "people" && "opacity-60",
                      )}
                    >
                      <Users className="h-3 w-3 shrink-0" />
                      {blendText(blend)}
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
          {!coBlend && (
            <p className="mt-2.5 text-[11px] text-ink-muted">
              No employee countries yet for this company: they come with the staff count after a lookup or refresh.
            </p>
          )}
        </div>
      )}
    </div>
  );
}

/** How many employees work in each country, and the hourly rate each country's people are costed at. */
function CountryTable({
  rows,
  blendRate,
}: {
  rows: { country: string; n: number; region: ReturnType<typeof regionForCountry> }[];
  blendRate: number | null;
}) {
  const total = rows.reduce((a, r) => a + r.n, 0);
  const priced = rows.filter((r) => r.region).reduce((a, r) => a + r.n, 0);
  return (
    <div className="mb-3.5 overflow-hidden rounded-btn border border-line">
      <table className="w-full text-xs">
        <caption className="sr-only">Employees by country</caption>
        <thead className="bg-bg/60 font-mono text-[10px] uppercase tracking-[0.14em] text-ink-muted">
          <tr>
            <th className="px-3 py-2 text-left font-medium">Country</th>
            <th className="px-3 py-2 text-right font-medium">Employees</th>
            <th className="px-3 py-2 text-right font-medium">Share</th>
            <th className="px-3 py-2 text-right font-medium">Rate / hour</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.country} className="border-t border-line even:bg-tile/45">
              <td className="px-3 py-1.5 font-medium text-ink">{r.country}</td>
              <td className="px-3 py-1.5 text-right tnum text-ink">{r.n.toLocaleString("en-US")}</td>
              <td className="px-3 py-1.5 text-right tnum text-ink-muted">{Math.round((r.n / total) * 100)}%</td>
              <td className="px-3 py-1.5 text-right tnum">
                {r.region ? (
                  <span className="font-semibold text-ink">
                    ${r.region.rate.toFixed(2)}
                    {r.region.label !== r.country && (
                      <span className="ml-1 font-normal text-ink-muted">({r.region.label})</span>
                    )}
                  </span>
                ) : (
                  <span className="text-ink-muted">no rate yet, left out</span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="border-t-2 border-ink/80 bg-bg/60 font-semibold text-ink">
            <td className="px-3 py-2">Total</td>
            <td className="px-3 py-2 text-right tnum">{total.toLocaleString("en-US")}</td>
            <td className="px-3 py-2 text-right tnum text-ink-muted">
              {priced < total ? `${priced.toLocaleString("en-US")} priced` : ""}
            </td>
            <td className="px-3 py-2 text-right tnum">
              {blendRate != null ? `$${blendRate.toFixed(2)} average` : "–"}
            </td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}
