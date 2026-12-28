"use client";
import { useContext } from "react";
import type { Tone } from "@/lib/tones";
import { cn } from "@/lib/utils";
import { EditContext, TONE } from "./chip";

const LEGEND: { tone: Tone; label: string }[] = [
  { tone: "prospect", label: "Prospect fact (company data)" },
  { tone: "ae", label: "Entered by the AE" },
  { tone: "public", label: "Public fact (US government, BLS)" },
  { tone: "techjays", label: "Techjays fact (published or internal)" },
  { tone: "assumption", label: "Assumption, to replace" },
  { tone: "result", label: "Result" },
];

export function Swatch({ tone }: { tone: Tone }) {
  return <span className={cn("inline-block h-3 w-3 shrink-0 rounded-[3px] border", TONE[tone])} aria-hidden />;
}

/** What clients read instead of the AE's wording, on pages where nothing can be edited. */
const CLIENT_LABEL: Partial<Record<Tone, string>> = {
  prospect: "Your company data",
  ae: "Entered by Techjays",
  assumption: "Assumption, to confirm with you",
};

export function Legend() {
  const ed = useContext(EditContext);
  const client = !ed || ed.client || ed.readOnly;
  const items = ed?.client ? [{ tone: "yours" as const, label: "Changed by you" }, ...LEGEND] : LEGEND;
  return (
    <div className="flex flex-wrap gap-x-5 gap-y-1.5 text-xs text-ink">
      {items.map((l) => (
        <span key={l.tone} className="inline-flex items-center gap-1.5">
          <Swatch tone={l.tone} /> {(client && CLIENT_LABEL[l.tone]) || l.label}
        </span>
      ))}
    </div>
  );
}
