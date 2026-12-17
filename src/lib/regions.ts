import { DEFAULT_SETTINGS, type CalcResult } from "./calculator";
import { DEPARTMENTS, type DeptKey } from "./fields";

/**
 * Employer cost per hour (salary + benefits and employer taxes, USD) by region, for companies whose staff
 * are not US-based. The US rate is the BLS figure the calculator uses by default; the others are rounded
 * estimates from national statistics and are shown as estimates to confirm with the prospect.
 */
interface Region {
  key: string;
  label: string;
  rate: number;
  source: string;
  estimate: boolean;
}

export const REGIONS: Region[] = [
  {
    key: "us",
    label: "United States",
    rate: DEFAULT_SETTINGS.cost_per_hour,
    source: "US Bureau of Labor Statistics, private-sector average with benefits",
    estimate: false,
  },
  { key: "ca", label: "Canada", rate: 32, source: "Statistics Canada earnings + employer costs", estimate: true },
  { key: "uk", label: "United Kingdom", rate: 32, source: "ONS earnings + employer NI and pension", estimate: true },
  {
    key: "weu",
    label: "Western Europe",
    rate: 47,
    source: "Eurostat hourly labour cost, Germany, France, Netherlands, Belgium",
    estimate: true,
  },
  {
    key: "eeu",
    label: "Eastern Europe",
    rate: 16,
    source: "Eurostat hourly labour cost, Poland and region",
    estimate: true,
  },
  { key: "au", label: "Australia", rate: 40, source: "ABS earnings + superannuation and payroll tax", estimate: true },
  {
    key: "latam",
    label: "Latin America",
    rate: 7,
    source: "Office-staff pay + benefits, Mexico, Brazil, Colombia",
    estimate: true,
  },
  { key: "in", label: "India", rate: 6, source: "Office and IT staff pay + benefits", estimate: true },
  { key: "ph", label: "Philippines", rate: 4, source: "Office and BPO staff pay + benefits", estimate: true },
];

/** The region whose rate is in use, or null for a rate typed by hand. */
export function regionForRate(rate: number): Region | null {
  return REGIONS.find((r) => Math.abs(r.rate - rate) < 0.005) ?? null;
}

/** One line for the screen and the CXO summary: which region and rate the costs use. */
export function rateLabel(rate: number): string {
  const r = regionForRate(rate);
  const usd = `$${rate.toFixed(2)} an hour`;
  if (!r) return `${usd} (rate entered for this company)`;
  return `${r.label}: ${usd}${r.estimate ? " (estimate)" : ""}`;
}

const COUNTRY_REGION: Record<string, string> = {
  "united states": "us",
  usa: "us",
  us: "us",
  "united states of america": "us",
  canada: "ca",
  "united kingdom": "uk",
  uk: "uk",
  "great britain": "uk",
  england: "uk",
  scotland: "uk",
  wales: "uk",
  "northern ireland": "uk",
  ...Object.fromEntries(
    [
      "germany",
      "france",
      "netherlands",
      "belgium",
      "luxembourg",
      "austria",
      "switzerland",
      "ireland",
      "denmark",
      "sweden",
      "norway",
      "finland",
      "iceland",
      "spain",
      "portugal",
      "italy",
    ].map((c) => [c, "weu"]),
  ),
  ...Object.fromEntries(
    [
      "poland",
      "czech republic",
      "czechia",
      "slovakia",
      "hungary",
      "romania",
      "bulgaria",
      "croatia",
      "serbia",
      "slovenia",
      "ukraine",
      "lithuania",
      "latvia",
      "estonia",
    ].map((c) => [c, "eeu"]),
  ),
  australia: "au",
  "new zealand": "au",
  ...Object.fromEntries(
    [
      "mexico",
      "brazil",
      "argentina",
      "colombia",
      "chile",
      "peru",
      "costa rica",
      "uruguay",
      "ecuador",
      "guatemala",
      "dominican republic",
    ].map((c) => [c, "latam"]),
  ),
  india: "in",
  philippines: "ph",
};

/** The region a country falls in (country name as a data provider gives it), or null when it has no region here. */
export function regionForCountry(country: string): Region | null {
  const key = COUNTRY_REGION[country.trim().toLowerCase()];
  return REGIONS.find((r) => r.key === key) ?? null;
}

/** A region the people data points to for one team: the region most of its people with a known country are in. */
export interface RegionHint {
  region: Region;
  /** People in that region, and people with a known country. */
  inRegion: number;
  known: number;
}

/**
 * Suggests a team's region from its people's countries ({ "India": 34, "United States": 4 }). Only when at least
 * 3 people have a known country and more than half of them are in one region; otherwise null.
 */
export function regionHint(countries: Record<string, number> | undefined): RegionHint | null {
  if (!countries) return null;
  const byRegion = new Map<string, number>();
  let known = 0;
  for (const [c, n] of Object.entries(countries)) {
    const r = regionForCountry(c);
    if (!r || !(n > 0)) continue;
    known += n;
    byRegion.set(r.key, (byRegion.get(r.key) ?? 0) + n);
  }
  const [key, inRegion] = [...byRegion.entries()].sort((a, b) => b[1] - a[1])[0] ?? [];
  if (!key || known < 3 || inRegion! * 2 <= known) return null;
  return { region: REGIONS.find((r) => r.key === key)!, inRegion: inRegion!, known };
}

/** Teams whose staff use another rate than the company's, in plain words ("Finance: India, $6.00 an hour"). */
export function teamRates(r: CalcResult): { dept: DeptKey; label: string; rate: number; text: string }[] {
  const seen = new Set<string>();
  const out: { dept: DeptKey; label: string; rate: number; text: string }[] = [];
  for (const x of r.rows) {
    if (!x.inPitch || x.kind !== "hours" || seen.has(x.dept) || Math.abs(x.rate - r.costPerHour) < 0.005) continue;
    seen.add(x.dept);
    const label = DEPARTMENTS.find((d) => d.key === x.dept)?.label ?? x.dept;
    out.push({ dept: x.dept, label, rate: x.rate, text: `${label}: ${rateLabel(x.rate)}` });
  }
  return out;
}
