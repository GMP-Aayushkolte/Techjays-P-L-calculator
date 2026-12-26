import { AlertTriangle, ShieldCheck } from "lucide-react";
import type { CalcResult } from "@/lib/calculator";
import { money } from "./area-text";

/** What the caps changed and anything a CFO would question, shown to the AE above the steps. */
export function CredibilityPanel({ r }: { r: CalcResult }) {
  if (!r.flags.length && !r.caps.length) return null;
  const warn = r.flags.length > 0;
  const count = r.flags.length + r.caps.length;
  return (
    <details className="group rounded-btn border border-line bg-card text-sm open:pb-3">
      <summary className="flex cursor-pointer list-none items-center gap-2 px-3 py-2 text-xs">
        {warn ? (
          <AlertTriangle className="h-4 w-4 shrink-0 text-orange-500" />
        ) : (
          <ShieldCheck className="h-4 w-4 shrink-0 text-ink-muted" />
        )}
        <span className="font-semibold text-ink">{warn ? "Check before sharing" : "Credibility caps applied"}</span>
        <span className="text-ink-muted">
          {count} {count === 1 ? "note" : "notes"} for the AE only · not shown to the CXO
        </span>
        <span className="ml-auto text-ink-muted transition group-open:rotate-90">›</span>
      </summary>
      <ul className="space-y-1 px-9 text-xs leading-relaxed">
        {r.flags.map((f) => (
          <li key={f} className="text-ink">
            {f}
          </li>
        ))}
        {r.caps.map((c) => (
          <li key={c.text} className="text-ink-muted">
            {c.text} Counted {money(c.after)} instead of {money(c.before)}.
          </li>
        ))}
      </ul>
    </details>
  );
}
