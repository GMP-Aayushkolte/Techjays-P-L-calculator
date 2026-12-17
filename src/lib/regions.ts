import { DEFAULT_SETTINGS } from "./calculator";

/**
 * Employer cost per hour (salary + benefits and employer taxes, USD) by region, for companies whose staff
 * are not US-based. The US rate is the BLS figure the calculator uses by default; the others are rounded
 * estimates from national statistics and are shown as estimates to confirm with the prospect.
 */
export interface Region {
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
