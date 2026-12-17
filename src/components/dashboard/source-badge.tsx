import { Pencil } from "lucide-react";
import { cn } from "@/lib/utils";
import { SOURCE_LABEL, type DbSource } from "@/lib/fields";

export type BadgeKind = DbSource | "assumption";

// Same pill shape for every source; only the tint changes.
const STYLE: Record<BadgeKind, string> = {
  apollo: "bg-accent/[0.12] text-accent-ink border-transparent",
  clay: "bg-tj-navy/10 text-tj-navy border-transparent dark:bg-white/10 dark:text-white",
  moldsets: "bg-ink-muted/[0.12] text-ink-muted border-transparent",
  manual: "bg-card text-ink border-tj-navy dark:border-white",
  assumption: "bg-card text-assumption border-dashed border-assumption",
  default: "bg-transparent text-ink-muted border-dashed border-ink-muted/50",
};

export function SourceBadge({ kind, className }: { kind: BadgeKind; className?: string }) {
  const label = kind === "assumption" ? "Assumption" : SOURCE_LABEL[kind];
  return (
    <span
      className={cn(
        "inline-flex h-5 shrink-0 items-center gap-1 rounded-full border px-2 text-[11px] font-semibold leading-none",
        STYLE[kind],
        className,
      )}
    >
      {kind === "manual" && <Pencil className="h-3 w-3" aria-hidden />}
      {label}
    </span>
  );
}
