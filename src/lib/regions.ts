import { DEFAULT_SETTINGS, deptRateKey, peopleKey, type CalcResult } from "./calculator";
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
  { key: "ru", label: "Russia", rate: 8, source: "Rosstat office pay + employer social contributions", estimate: true },
  {
    key: "za",
    label: "South Africa",
    rate: 10,
    source: "Stats SA formal-sector earnings + employer costs",
    estimate: true,
  },
  { key: "my", label: "Malaysia", rate: 6, source: "DOSM salaries + EPF and SOCSO", estimate: true },
  { key: "ke", label: "Kenya", rate: 3, source: "KNBS formal-sector earnings + employer costs", estimate: true },
];

/** The region whose rate is in use, or null for a rate typed by hand. */
export function regionForRate(rate: number): Region | null {
  return REGIONS.find((r) => Math.abs(r.rate - rate) < 0.005) ?? null;
}

/** One line for the screen and the CXO summary: which region and rate the costs use. */
export function rateLabel(rate: number, from?: "default" | "people" | "set"): string {
  if (from === "people") return `$${rate.toFixed(2)} an hour, blended from where the employees work (estimate)`;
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
  russia: "ru",
  "russian federation": "ru",
  "south africa": "za",
  malaysia: "my",
  kenya: "ke",
};

/** The region a country falls in (country name as a data provider gives it), or null when it has no region here. */
export function regionForCountry(country: string): Region | null {
  const key = COUNTRY_REGION[country.trim().toLowerCase()];
  return REGIONS.find((r) => r.key === key) ?? null;
}

/** Where a group of people work, blended into one cost per hour (weighted by people in each region). */
interface Blend {
  rate: number;
  /** People in a country with a region, and people in countries without one (left out of the rate). */
  known: number;
  unknown: number;
  parts: { region: Region; n: number }[];
}

/** Every employee with a known country counts: one is enough to set a team's rate, or the company's. */
export const MIN_TEAM_PEOPLE = 1;
const MIN_COMPANY_PEOPLE = 1;

/** Blends { country: people } into one rate, or null when fewer than `min` people have a country with a region. */
export function blendRate(countries: Record<string, number> | undefined, min = 1): Blend | null {
  const by = new Map<string, number>();
  let unknown = 0;
  for (const [c, n] of Object.entries(countries ?? {})) {
    if (!(n > 0)) continue;
    const r = regionForCountry(c);
    if (r) by.set(r.key, (by.get(r.key) ?? 0) + n);
    else unknown += n;
  }
  const parts = [...by.entries()]
    .map(([k, n]) => ({ region: REGIONS.find((r) => r.key === k)!, n }))
    .sort((a, b) => b.n - a.n);
  const known = parts.reduce((a, p) => a + p.n, 0);
  if (!known || known < min) return null;
  const rate = Math.round((parts.reduce((a, p) => a + p.region.rate * p.n, 0) / known) * 100) / 100;
  return { rate, known, unknown, parts };
}

/** Where a company's people work: per team ({ dept_finance: { India: 241 } }) and, from MoltSets, overall. */
export interface CountryMix {
  countries: Record<string, Record<string, number>>;
  companyCountries: Record<string, number>;
}

/** The whole company's blend: MoltSets' company counts when there are enough, else every team's people added up. */
export function companyBlend(mix: CountryMix): Blend | null {
  return blendRate(companyCountries(mix), MIN_COMPANY_PEOPLE);
}

/**
 * The calculator's settings with the rates from where the employees work: the company's and each team's with
 * enough people, stored as "people:<key>" under the AE's own changes, which always win.
 */
export function withPeopleRates<T extends object>(
  settings: T,
  overrides: Record<string, number>,
  mix: CountryMix | null | undefined,
): T {
  const out: Record<string, number> = {};
  if (mix) {
    const co = companyBlend(mix);
    if (co && !("cost_per_hour" in overrides)) out[peopleKey("cost_per_hour")] = co.rate;
    for (const d of DEPARTMENTS) {
      const b = blendRate(mix.countries[d.key], MIN_TEAM_PEOPLE);
      if (b) out[peopleKey(deptRateKey(d.key))] = b.rate;
    }
  }
  return { ...settings, ...out, ...overrides };
}

/** Every employee's country added up for the whole company: MoltSets' company counts if any, else every team's. */
export function companyCountries(mix: CountryMix): Record<string, number> {
  if (Object.keys(mix.companyCountries).length) return mix.companyCountries;
  const all: Record<string, number> = {};
  for (const c of Object.values(mix.countries)) for (const [k, n] of Object.entries(c)) all[k] = (all[k] ?? 0) + n;
  return all;
}

/** "India 241 · United States 28 · 12 elsewhere" for a blend. */
export function blendText(b: Blend): string {
  const parts = b.parts.slice(0, 3).map((p) => `${p.region.label} ${p.n.toLocaleString("en-US")}`);
  const rest = b.parts.slice(3).reduce((a, p) => a + p.n, 0) + b.unknown;
  if (rest) parts.push(`${rest.toLocaleString("en-US")} elsewhere`);
  return parts.join(" · ");
}

/** Teams whose staff use another rate than the company's, in plain words ("Finance: India, $6.00 an hour"). */
export function teamRates(r: CalcResult): { dept: DeptKey; label: string; rate: number; text: string }[] {
  const seen = new Set<string>();
  const out: { dept: DeptKey; label: string; rate: number; text: string }[] = [];
  for (const x of r.rows) {
    if (!x.inPitch || x.kind !== "hours" || seen.has(x.dept) || Math.abs(x.rate - r.costPerHour) < 0.005) continue;
    seen.add(x.dept);
    const label = DEPARTMENTS.find((d) => d.key === x.dept)?.label ?? x.dept;
    const text =
      x.rateFrom === "people"
        ? `${label}: $${x.rate.toFixed(2)} an hour, from where its employees work`
        : `${label}: ${rateLabel(x.rate)}`;
    out.push({ dept: x.dept, label, rate: x.rate, text });
  }
  return out;
}
