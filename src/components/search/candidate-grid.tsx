import { ArrowRight, MapPin, Users } from "lucide-react";
import { fmt } from "@/lib/utils";
import type { Candidate } from "./types";

/** Companies that match what was typed, to pick one from. */
export function CandidateGrid({
  candidates,
  onChoose,
}: {
  candidates: Candidate[];
  onChoose: (domain: string) => void;
}) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {candidates.map((c) => (
        <button
          key={c.domain}
          onClick={() => onChoose(c.domain)}
          className="card group text-left transition-colors hover:border-accent focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-btn bg-tj-navy font-heading text-sm font-bold text-white">
              {c.name.slice(0, 1).toUpperCase()}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate font-heading font-bold text-ink">{c.name}</p>
              <p className="truncate text-sm text-accent-ink">{c.domain}</p>
              <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-muted">
                {(c.city || c.country) && (
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5" /> {[c.city, c.country].filter(Boolean).join(", ")}
                  </span>
                )}
                {c.employees != null && (
                  <span className="inline-flex items-center gap-1 tnum">
                    <Users className="h-3.5 w-3.5" /> {fmt.int(c.employees)} employees
                  </span>
                )}
              </div>
            </div>
            <ArrowRight className="h-4 w-4 text-ink-muted group-hover:text-accent-ink" />
          </div>
        </button>
      ))}
    </div>
  );
}
