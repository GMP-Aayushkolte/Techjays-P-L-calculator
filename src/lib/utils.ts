import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

const usd0 = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
const int = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
const one = new Intl.NumberFormat("en-US", { maximumFractionDigits: 1, minimumFractionDigits: 1 });

export const fmt = {
  usd: (v: number | null | undefined) => (v == null || !Number.isFinite(v) ? "–" : usd0.format(Math.round(v))),
  /** $1.11B / $1.2M / $840K for headline-sized numbers. */
  usdShort: (v: number | null | undefined) => {
    if (v == null || !Number.isFinite(v)) return "–";
    const a = Math.abs(v);
    const sign = v < 0 ? "−" : "";
    if (a >= 1e9) return `${sign}$${(a / 1e9).toFixed(2)}B`;
    // Three significant figures at most: $641M, $27.9M, $2.35M.
    if (a >= 1e6) return `${sign}$${(a / 1e6).toFixed(a >= 1e8 ? 0 : a >= 1e7 ? 1 : 2)}M`;
    if (a >= 1e3) return `${sign}$${Math.round(a / 1e3)}K`;
    return `${sign}$${Math.round(a)}`;
  },
  // A real minus sign (−), the same one the money amounts use.
  int: (v: number | null | undefined) => (v == null || !Number.isFinite(v) ? "–" : int.format(v).replace("-", "−")),
  one: (v: number | null | undefined) => (v == null || !Number.isFinite(v) ? "–" : one.format(v).replace("-", "−")),
  pct: (v: number | null | undefined, digits = 1) => (v == null || !Number.isFinite(v) ? "–" : `${v.toFixed(digits)}%`),
};

export function timeAgo(iso: string | null | undefined): string {
  if (!iso) return "never";
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  const d = Math.floor(s / 86400);
  return d === 1 ? "1 day ago" : `${d} days ago`;
}
