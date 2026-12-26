"use client";
import { useEffect, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { runCascade } from "@/components/motion/liquid-light";
import type { SessionApi } from "./use-session";
import { SectionTitle } from "./calc-header";
import type { StaffTone } from "@/lib/tones";
import { HoursTable } from "./hours-table";
import { Legend } from "./legend";

/** The working behind the return: staff time, AI time cut, hours and people saved, area by area. */
export function CalculationView({
  api,
  staffTone,
  onBack,
  undo,
}: {
  api: SessionApi;
  staffTone: StaffTone;
  onBack: () => void;
  undo: React.ReactNode;
}) {
  const company = api.data.company.name;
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

  // After a Calculation click, the figures light up in a cascade as the view opens (liquid-light.ts).
  useEffect(() => runCascade(document.getElementById("calc-steps")), []);

  return (
    <div className="space-y-8">
      {/* Sticky bar: the way back to the overview. */}
      <div
        style={{ top }}
        className="sticky z-20 -mx-4 border-b border-line bg-bg/85 px-4 py-2.5 backdrop-blur md:-mx-8 md:px-8"
      >
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <Button variant="outline" size="sm" onClick={onBack}>
            <ArrowLeft className="h-4 w-4" /> Overview
          </Button>
          <div className="hidden min-w-0 sm:block">
            <p className="font-heading text-base font-bold leading-tight text-ink">Calculation</p>
            <p className="truncate text-[11px] text-ink-muted">
              How the return for {company} is worked out, step by step
            </p>
          </div>
        </div>
      </div>

      <section id="calc-steps" className="scroll-mt-40 space-y-3">
        <SectionTitle title="Hours saved, area by area" note={undo} />
        <Legend />
        <HoursTable r={api.result} staffTone={staffTone} />
      </section>
    </div>
  );
}
