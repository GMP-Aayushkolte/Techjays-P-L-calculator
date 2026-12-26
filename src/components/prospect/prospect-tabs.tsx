"use client";
import { useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";

const TABS = [
  { key: "calculation", label: "Calculator" },
  { key: "summary", label: "CXO summary" },
] as const;

/** The prospect's two views. Both stay on the page, so "Save as PDF" prints them together. */
export function ProspectTabs({
  status,
  ...views
}: Record<(typeof TABS)[number]["key"], ReactNode> & {
  /** Shown next to the tabs in both views. */
  status?: ReactNode;
}) {
  const [open, setOpen] = useState<(typeof TABS)[number]["key"]>("calculation");
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  return (
    <>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
        <div
          role="tablist"
          aria-label="Business case"
          className="no-print inline-flex rounded-full bg-white p-1 shadow-sm"
        >
          {TABS.map(({ key, label }, i) => (
            <button
              key={key}
              ref={(el) => {
                buttons.current[i] = el;
              }}
              type="button"
              role="tab"
              id={`tab-${key}`}
              aria-selected={open === key}
              aria-controls={`view-${key}`}
              tabIndex={open === key ? 0 : -1}
              onClick={() => setOpen(key)}
              onKeyDown={(e) => {
                if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
                const other = 1 - i;
                setOpen(TABS[other].key);
                buttons.current[other]?.focus();
              }}
              className={cn(
                "rounded-full px-5 py-2 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4048C8]",
                open === key ? "bg-[#191A42] text-white" : "text-deck-ink/70 hover:text-deck-ink",
              )}
            >
              {label}
            </button>
          ))}
        </div>
        {status}
      </div>
      {TABS.map(({ key }) => (
        <div
          key={key}
          role="tabpanel"
          id={`view-${key}`}
          aria-labelledby={`tab-${key}`}
          className={cn("space-y-6", open !== key && "hidden print:block")}
        >
          {views[key]}
        </div>
      ))}
    </>
  );
}
