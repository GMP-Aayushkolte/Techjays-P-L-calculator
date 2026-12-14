import { cn, fmt } from "@/lib/utils";

export interface HomeStats {
  total: number;
  ready: number; // done + partial: a calculator is open for these
  needsChoice: number;
  notFound: number;
  failed: number;
  last7d: number;
  companies: number;
  sources: { key: "apollo" | "clay" | "moldsets"; label: string; ok: number; notFound: number; failed: number; credits: number }[];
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
      {tiles.map((t) => (
        <div
          key={t.label}
          className={cn("rounded-card p-4 md:p-5", t.hero ? "border-2 border-accent bg-tj-navy text-white" : "bg-tile")}
        >
          <p className={cn("font-heading text-3xl font-extrabold tnum md:text-4xl", t.hero ? "text-accent" : "text-ink")}>{fmt.int(t.n)}</p>
          <p className={cn("mt-1 text-sm", t.hero ? "text-white/85" : "text-ink-muted")}>{t.label}</p>
        </div>
      ))}
    </div>
  );
}

function Bar({ label, n, max, accent }: { label: string; n: number; max: number; accent?: boolean }) {
  const pct = max ? Math.max((n / max) * 100, n ? 2 : 0) : 0;
  return (
    <div className="grid grid-cols-[minmax(0,9rem)_1fr_3rem] items-center gap-3 text-sm">
      <span className="truncate text-ink">{label}</span>
      <span className="h-3.5 overflow-hidden rounded-full bg-tile">
        <span className={cn("block h-full rounded-full", accent ? "bg-accent" : "bg-tj-navy dark:bg-white")} style={{ width: `${pct}%` }} />
      </span>
      <span className="text-right font-semibold tnum text-ink">{fmt.int(n)}</span>
    </div>
  );
}

/** "How lookups resolve" funnel, per-source results, and the black trust callout. */
export function Overview({ s }: { s: HomeStats }) {
  const matched = s.ready + s.needsChoice;
  return (
    <section className="card grid gap-8 lg:grid-cols-[1fr_1fr_minmax(0,20rem)]">
      <div>
        <p className="section-label">How lookups resolve</p>
        <div className="mt-4 space-y-3">
          <Bar label="Lookups run" n={s.total} max={s.total} />
          <Bar label="Company matched" n={matched} max={s.total} />
          <Bar label="Calculator ready" n={s.ready} max={s.total} accent />
        </div>
        <p className="mt-4 text-xs leading-relaxed text-ink-muted">
          Dropped: {fmt.int(s.needsChoice)} waiting for a company to be picked · {fmt.int(s.notFound)} not found by any source ·{" "}
          {fmt.int(s.failed)} failed (n8n or provider error)
        </p>
      </div>

      <div>
        <p className="section-label">Where the data comes from</p>
        <ul className="mt-4 divide-y divide-line text-sm">
          {s.sources.map((src) => (
            <li key={src.key} className="flex items-baseline justify-between gap-3 py-2.5 first:pt-0">
              <span className="text-ink">{src.label}</span>
              <span className="text-right text-ink-muted tnum">
                <strong className="font-semibold text-ink">{fmt.int(src.ok)}</strong> found · {fmt.int(src.notFound)} not found
                {src.failed > 0 && <span className="text-bad"> · {fmt.int(src.failed)} failed</span>}
              </span>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-xs text-ink-muted">
          Credits used: {s.sources.map((x) => `${x.label} ${fmt.one(x.credits)}`).join(" · ")}
        </p>
      </div>

      <div className="rounded-card bg-tj-navy p-5 text-white dark:bg-tile">
        <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-accent">Why the numbers can be trusted</p>
        <p className="mt-2 font-heading text-4xl font-extrabold text-accent">100%</p>
        <p className="mt-1 text-sm font-semibold">of values carry their source.</p>
        <p className="mt-3 text-sm leading-relaxed text-white/75">
          Every input shows where it came from: Apollo, Clay, MoltSets, an AE edit or a default. Edits are logged, assumptions are tagged
          wherever they move a result, and revenue is never shown. Savings count only hires the prospect would otherwise make.
        </p>
      </div>
    </section>
  );
}
