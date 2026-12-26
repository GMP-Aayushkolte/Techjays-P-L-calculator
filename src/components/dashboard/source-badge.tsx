import { Pencil } from "lucide-react";
import { cn } from "@/lib/utils";
import { SOURCE_LABEL, type DbSource } from "@/lib/fields";

// Same pill shape for every source; only the tint changes.
const STYLE: Record<DbSource, string> = {
  apollo: "bg-accent/[0.12] text-accent-ink border-transparent",
  clay: "bg-tj-navy/10 text-tj-navy border-transparent dark:bg-white/10 dark:text-white",
  moldsets: "bg-ink-muted/[0.12] text-ink-muted border-transparent",
  manual: "bg-card text-ink border-tj-navy dark:border-white",
  default: "bg-transparent text-ink-muted border-dashed border-ink-muted/50",
};

export function SourceBadge({ kind, className }: { kind: DbSource; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex h-5 shrink-0 items-center gap-1 rounded-full border px-2 text-[11px] font-semibold leading-none",
        STYLE[kind],
        className,
      )}
    >
      {kind === "manual" && <Pencil className="h-3 w-3" aria-hidden />}
      {SOURCE_LABEL[kind]}
    </span>
  );
}
