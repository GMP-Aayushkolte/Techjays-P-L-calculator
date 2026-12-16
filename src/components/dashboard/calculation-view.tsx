"use client";
import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, ExternalLink } from "lucide-react";
import { ALL_AREAS, calculateRange } from "@/lib/calculator";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Reveal } from "@/components/motion/reveal";
import { CxoDeck, deckFont } from "@/components/cxo/cxo-deck";
import type { SessionApi } from "./use-session";
import { SectionTitle } from "./calc-header";
import { StaffTable } from "./inputs-panels";
import { CalcSteps, CostPerEmployeeStep, Footnotes, Legend, PctSources, staffSummary, type StaffTone } from "./outcomes-panels";

const JUMPS = [
  { id: "calc-steps", label: "Steps" },
  { id: "calc-sources", label: "Sources" },
  { id: "calc-cxo", label: "CXO summary" },
];

/**
 * The full working: every step of the return in order (staff time, AI cut, hours, people, revenue, cost,
 * P&L, ROI, three years), where each number comes from, and the CXO summary on the same live numbers.
 */
export function CalculationView({
  api,
  staffTone,
  onBack,
  onShare,
  undo,
}: {
  api: SessionApi;
  staffTone: StaffTone;
  onBack: () => void;
  onShare: () => void;
  undo: React.ReactNode;
}) {
  const company = api.data.company.name;
  // Same inputs, settings and price as the dashboard's result, so the CXO slides match it number for number.
  const range = useMemo(
    () => calculateRange({ inputs: api.inputs, origins: api.origins, settings: api.settings, areas: ALL_AREAS, price: api.meta.price }),
    [api.inputs, api.origins, api.settings, api.meta.price],
  );
  const empty = api.result.annualValue <= 0;
  // Sit just under the app's top bar, which is sticky from tablet width up.
  const [top, setTop] = useState(0);
  useEffect(() => {
    const bar = document.querySelector("body header");
    if (!bar) return;
    const fit = () => setTop(getComputedStyle(bar).position === "sticky" ? bar.getBoundingClientRect().height : 0);
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(bar);
    window.addEventListener("resize", fit);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", fit);
    };
  }, []);

  return (
    <div className="space-y-8">
      {/* Sticky bar: the way back, and a jump to each part. */}
      <div style={{ top }} className="sticky z-20 -mx-4 border-b border-line bg-bg/85 px-4 py-2.5 backdrop-blur md:-mx-8 md:px-8">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <Button variant="outline" size="sm" onClick={onBack}>
            <ArrowLeft className="h-4 w-4" /> Overview
          </Button>
          <div className="hidden min-w-0 sm:block">
            <p className="font-heading text-base font-extrabold leading-tight text-ink">Calculation</p>
            <p className="truncate text-[11px] text-ink-muted">How the return for {company} is worked out, step by step</p>
          </div>
          <nav className="ml-auto flex gap-0.5 sm:gap-1" aria-label="Parts of the calculation">
            {JUMPS.map((j) => (
              <a
                key={j.id}
                href={`#${j.id}`}
                onClick={(e) => {
                  e.preventDefault();
                  document.getElementById(j.id)?.scrollIntoView({ behavior: "smooth", block: "start" });
                }}
                className="whitespace-nowrap rounded-full px-2 py-1 text-xs sm:px-3 font-semibold text-ink-muted transition hover:bg-tile hover:text-ink"
              >
                {j.label}
              </a>
            ))}
          </nav>
        </div>
      </div>

      <section id="calc-steps" className="scroll-mt-40 space-y-3">
        <SectionTitle title="Every step, in order" note={undo} />
        <Legend />
        <CalcSteps r={api.result} staffTone={staffTone} scenario={api.meta.scenario} />
      </section>

      <Reveal as="section" id="calc-sources" className="scroll-mt-40 space-y-3">
        <SectionTitle title="Where every number comes from" />
        <CostPerEmployeeStep r={api.result} />
        <StaffTable api={api} />
        <PctSources settings={{ ...api.settings }} company={company} />
        <Footnotes r={api.result} company={company} staffLine={staffSummary(api.inputs)} />
      </Reveal>

      <Reveal as="section" id="calc-cxo" className="scroll-mt-40 space-y-3">
        <SectionTitle
          title="CXO summary"
          note={
            <button type="button" onClick={onShare} disabled={api.saving} className="link-arrow">
              Save and open the shareable page <ExternalLink className="h-3.5 w-3.5" />
            </button>
          }
        />
        {empty ? (
          <p className="rounded-card border border-line bg-card p-5 text-sm text-ink-muted">
            The CXO summary appears once there is value to show: enter the staff numbers first.
          </p>
        ) : (
          // The deck is light only, like the shared page, so it reads the same in either theme.
          <div className={cn(deckFont.variable, "deck space-y-6 rounded-[32px] bg-deck-page p-3 font-sans text-deck-ink sm:p-5")}>
            <CxoDeck company={company} range={range} settings={api.settings} />
          </div>
        )}
      </Reveal>
    </div>
  );
}
