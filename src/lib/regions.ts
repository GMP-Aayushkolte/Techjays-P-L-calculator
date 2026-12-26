import { DEFAULT_SETTINGS, deptRateKey, peopleKey, type CalcResult, type RateFrom, type Settings } from "./calculator";
import { DEPARTMENTS } from "./fields";

/** Employer cost per hour (salary, benefits and employer taxes, in USD) for staff in one part of the world. */
interface Region {
  key: string;
  label: string;
  rate: number;
}

/**
 * The US rate is the public figure the calculator uses by default. The others are rounded estimates from the
 * national statistics named beside them, and are shown as estimates to confirm with the prospect.
 */
export const REGIONS: Region[] = [
  // US Bureau of Labor Statistics, private-sector average with benefits
  { key: "us", label: "United States", rate: DEFAULT_SETTINGS.cost_per_hour },
  // Statistics Canada earnings + employer costs
  { key: "ca", label: "Canada", rate: 32 },
  // ONS earnings + employer NI and pension
  { key: "uk", label: "United Kingdom", rate: 32 },
  // Eurostat hourly labour cost: Germany, France, Netherlands, Belgium
  { key: "weu", label: "Western Europe", rate: 47 },
  // Eurostat hourly labour cost: Poland and region
  { key: "eeu", label: "Eastern Europe", rate: 16 },
  // ABS earnings + superannuation and payroll tax
  { key: "au", label: "Australia", rate: 40 },
  // Office-staff pay + benefits: Mexico, Brazil, Colombia
  { key: "latam", label: "Latin America", rate: 7 },
  // Office and IT staff pay + benefits
  { key: "in", label: "India", rate: 6 },
  // Office and BPO staff pay + benefits
  { key: "ph", label: "Philippines", rate: 4 },
  // Rosstat office pay + employer social contributions
  { key: "ru", label: "Russia", rate: 8 },
  // Stats SA formal-sector earnings + employer costs
  { key: "za", label: "South Africa", rate: 10 },
  // DOSM salaries + EPF and SOCSO
  { key: "my", label: "Malaysia", rate: 6 },
  // KNBS formal-sector earnings + employer costs
  { key: "ke", label: "Kenya", rate: 3 },
];

/** The region whose rate is in use, or null for a rate typed by hand. */
export function regionForRate(rate: number): Region | null {
  return REGIONS.find((r) => Math.abs(r.rate - rate) < 0.005) ?? null;
}

/** One line for the screen and the CXO summary: which region and rate the costs use. */
export function rateLabel(rate: number, from?: RateFrom): string {
  if (from === "people") return `$${rate.toFixed(2)} an hour, blended from where the employees work (estimate)`;
  const r = regionForRate(rate);
  const usd = `$${rate.toFixed(2)} an hour`;
  if (!r) return `${usd} (rate entered for this company)`;
  return `${r.label}: ${usd}${r.key === "us" ? "" : " (estimate)"}`;
}

/** Country names as the data providers give them, by region. */
const COUNTRIES: Record<string, string[]> = {
  us: ["united states", "usa", "us", "united states of america"],
  ca: ["canada"],
  uk: ["united kingdom", "uk", "great britain", "england", "scotland", "wales", "northern ireland"],
  weu: [
    ...["germany", "france", "netherlands", "belgium", "luxembourg", "austria", "switzerland", "ireland"],
    ...["denmark", "sweden", "norway", "finland", "iceland", "spain", "portugal", "italy"],
  ],
  eeu: [
    ...["poland", "czech republic", "czechia", "slovakia", "hungary", "romania", "bulgaria", "croatia"],
    ...["serbia", "slovenia", "ukraine", "lithuania", "latvia", "estonia"],
  ],
  au: ["australia", "new zealand"],
  latam: [
    ...["mexico", "brazil", "argentina", "colombia", "chile", "peru", "costa rica", "uruguay", "ecuador"],
    ...["guatemala", "dominican republic"],
  ],
  in: ["india"],
  ph: ["philippines"],
  ru: ["russia", "russian federation"],
  za: ["south africa"],
  my: ["malaysia"],
  ke: ["kenya"],
};

/** The region a country falls in, or null when it has none here. */
export function regionForCountry(country: string): Region | null {
  const name = country.trim().toLowerCase();
  return REGIONS.find((r) => COUNTRIES[r.key].includes(name)) ?? null;
}

/**
 * One cost per hour for a group of people, { country: people }, weighted by how many work in each region.
 * People in a country without a region are left out; null when nobody else is left. One person is enough.
 */
export function blendRate(countries: Record<string, number> = {}): number | null {
  let people = 0;
  let cost = 0;
  for (const [country, n] of Object.entries(countries)) {
    const region = regionForCountry(country);
    if (!region || !(n > 0)) continue;
    people += n;
    cost += region.rate * n;
  }
  return people > 0 ? Math.round((cost / people) * 100) / 100 : null;
}

/** Where a company's people work: per team ({ dept_finance: { India: 241 } }) and, from MoltSets, overall. */
export interface CountryMix {
  countries: Record<string, Record<string, number>>;
  companyCountries: Record<string, number>;
}

/** Everyone's country for the whole company: MoltSets' own totals if there are any, else every team added up. */
function wholeCompany(mix: CountryMix): Record<string, number> {
  if (Object.keys(mix.companyCountries).length) return mix.companyCountries;
  const all: Record<string, number> = {};
  for (const team of Object.values(mix.countries))
    for (const [country, n] of Object.entries(team)) all[country] = (all[country] ?? 0) + n;
  return all;
}

/**
 * The calculator's settings with the rates from where the employees work, for the company and each team, stored as
 * "people:<key>" under the AE's own changes, which always win.
 */
export function withPeopleRates(
  settings: Settings,
  overrides: Record<string, number>,
  mix: CountryMix | null | undefined,
): Settings {
  const rates: Record<string, number> = {};
  if (mix) {
    const company = blendRate(wholeCompany(mix));
    if (company != null && !("cost_per_hour" in overrides)) rates[peopleKey("cost_per_hour")] = company;
    for (const { key } of DEPARTMENTS) {
      const team = blendRate(mix.countries[key]);
      if (team != null) rates[peopleKey(deptRateKey(key))] = team;
    }
  }
  return { ...settings, ...rates, ...overrides };
}

/** Teams whose staff use another rate than the company's, in plain words ("Finance: India, $6.00 an hour"). */
export function teamRates(r: CalcResult): { label: string; rate: number; text: string }[] {
  return DEPARTMENTS.flatMap(({ key, label }) => {
    const row = r.rows.find((x) => x.dept === key);
    if (!row || Math.abs(row.rate - r.costPerHour) < 0.005) return [];
    const text =
      row.rateFrom === "people"
        ? `${label}: $${row.rate.toFixed(2)} an hour, from where its employees work`
        : `${label}: ${rateLabel(row.rate)}`;
    return [{ label, rate: row.rate, text }];
  });
}
