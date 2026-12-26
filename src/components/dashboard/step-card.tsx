import type { ReactNode } from "react";

/** A titled card in the Calculation view. */
export function StepCard({ title, sub, children }: { title: string; sub?: string; children: ReactNode }) {
  return (
    <section className="rounded-card border border-line bg-card p-5 transition-shadow duration-300 hover:shadow-card">
      <header className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <div className="min-w-0">
          <h3 className="font-heading text-[17px] font-bold leading-tight text-ink">{title}</h3>
          {sub && <p className="mt-0.5 text-xs text-ink-muted">{sub}</p>}
        </div>
      </header>
      <div className="mt-4 space-y-2.5">{children}</div>
    </section>
  );
}
