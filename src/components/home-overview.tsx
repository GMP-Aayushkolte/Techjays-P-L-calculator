import { cn } from "@/lib/utils";
import { CountInt } from "@/components/motion/motion";

export interface HomeStats {
  total: number;
  ready: number; // done + partial: a calculator is open for these
  needsChoice: number;
  notFound: number;
  failed: number;
  last7d: number;
  companies: number;
}

/** Six stat tiles; the first is the black "hero" tile with the green number. */
export function StatTiles({ s }: { s: HomeStats }) {
  const tiles = [
    { n: s.ready, label: "Calculators ready to present", hero: true },
    { n: s.needsChoice, label: "Need a company picked" },
    { n: s.notFound, label: "No company found" },
    { n: s.total, label: "Lookups run" },
    { n: s.companies, label: "Companies enriched" },
    { n: s.last7d, label: "Lookups in the last 7 days" },
  ];
  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
      {tiles.map((t, i) => (
        <div
          key={t.label}
          style={{ animationDelay: `${200 + i * 70}ms` }}
          className={cn("animate-rise motion-lift rounded-card p-4 transition duration-200 hover:-translate-y-0.5 hover:shadow-card md:p-5", t.hero ? "border-2 border-accent bg-tj-navy text-white" : "bg-tile")}
        >
          <p className={cn("font-heading text-3xl font-extrabold tnum md:text-4xl", t.hero ? "text-accent" : "text-ink")}><CountInt value={t.n} /></p>
          <p className={cn("mt-1 text-sm", t.hero ? "text-white/85" : "text-ink-muted")}>{t.label}</p>
        </div>
      ))}
    </div>
  );
}
