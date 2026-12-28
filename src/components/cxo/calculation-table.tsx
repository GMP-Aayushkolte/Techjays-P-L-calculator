"use client";
import { useContext } from "react";
import { EditContext, type Editor } from "@/components/dashboard/chip";
import { HoursTable } from "@/components/dashboard/hours-table";
import { Legend } from "@/components/dashboard/legend";
import type { CalcResult } from "@/lib/calculator";
import type { StaffTone } from "@/lib/tones";

/**
 * The Calculation view's table inside the CXO summary: the same rows, numbers and colours, but nothing can be
 * changed. On a prospect's own link the numbers they changed in the Calculator tab keep their colour.
 */
export function CalculationTable({
  r,
  staffTone,
  changed = [],
}: {
  r: CalcResult;
  staffTone: StaffTone;
  /** Settings the AE changed for this company. */
  changed?: string[];
}) {
  const outer = useContext(EditContext);
  const locked: Editor = {
    client: outer?.client,
    overridden: outer?.overridden ?? new Set(changed),
    readOnly: true,
    canEdit: () => false,
    setInput: () => {},
    setSetting: () => {},
  };
  return (
    <EditContext.Provider value={locked}>
      <div className="mt-4 space-y-3">
        <Legend />
        <HoursTable r={r} staffTone={staffTone} />
      </div>
    </EditContext.Provider>
  );
}
