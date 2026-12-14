"use client";
import { Printer } from "lucide-react";

/** Opens every collapsed section, then the browser's print dialog ("Save as PDF"). */
export function PrintButton() {
  return (
    <button
      type="button"
      onClick={() => {
        document.querySelectorAll("details").forEach((d) => (d.open = true));
        window.print();
      }}
      className="no-print inline-flex h-9 items-center gap-2 rounded-btn border border-white/25 px-3.5 text-sm font-semibold text-white hover:bg-white/10"
    >
      <Printer className="h-4 w-4" /> Save as PDF
    </button>
  );
}
