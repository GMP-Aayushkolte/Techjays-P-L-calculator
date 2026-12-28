"use client";
import { useRef, useState, type ReactNode } from "react";
import { Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";

const TABS = [
  { key: "calculation", label: "Calculator" },
  { key: "summary", label: "CXO summary" },
] as const;

/**
 * The prospect's two views. "Save as PDF" always prints the CXO summary: it has the calculator's table too. Its tab glows
 * to invite a click: moving light until it is first opened, a still glow after that.
 */
export function ProspectTabs({
  status,
  ...views
}: Record<(typeof TABS)[number]["key"], ReactNode> & {
  /** Shown next to the tabs in both views. */
  status?: ReactNode;
}) {
  const [open, setOpen] = useState<(typeof TABS)[number]["key"]>("calculation");
  const [seen, setSeen] = useState(false);
  const show = (key: (typeof TABS)[number]["key"]) => {
    setOpen(key);
    if (key === "summary") setSeen(true);
  };
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  return (
    <>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
        <div
          role="tablist"
          aria-label="Business case"
          className="no-print isolate inline-flex gap-1 rounded-full bg-white p-1 shadow-sm"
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
              data-tour={`tab-${key}`}
              aria-selected={open === key}
              aria-controls={`view-${key}`}
              tabIndex={open === key ? 0 : -1}
              onClick={() => show(key)}
              onKeyDown={(e) => {
                if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
                const other = 1 - i;
                show(TABS[other].key);
                buttons.current[other]?.focus();
              }}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full border-2 border-transparent px-[18px] py-1.5 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4048C8]",
                open === key
                  ? "bg-[#191A42] text-white"
                  : key === "summary"
                    ? cn("cxo-glow text-deck-blue", !seen && "cxo-glow-live")
                    : "text-deck-ink/70 hover:text-deck-ink",
              )}
            >
              {key === "summary" && <Sparkles className="h-4 w-4" aria-hidden />}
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
          className={cn("space-y-6", open !== key && "hidden", key === "summary" ? "print:block" : "print:hidden")}
        >
          {views[key]}
        </div>
      ))}
    </>
  );
}
