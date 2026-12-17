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
          className={cn(
            "animate-rise motion-lift rounded-card p-4 transition duration-200 hover:-translate-y-0.5 hover:shadow-lift md:p-5",
            t.hero
              ? "bg-[linear-gradient(140deg,rgb(var(--hero-from)),rgb(var(--hero-to)))] text-white shadow-[0_12px_30px_rgb(0_0_0/0.22)]"
              : "bg-tile",
          )}
        >
          <p className={cn("font-heading text-3xl font-bold tnum md:text-4xl", t.hero ? "text-white" : "text-ink")}>
            <CountInt value={t.n} />
          </p>
          <p className={cn("mt-1 text-sm", t.hero ? "text-white/85" : "text-ink-muted")}>{t.label}</p>
        </div>
      ))}
    </div>
  );
}
