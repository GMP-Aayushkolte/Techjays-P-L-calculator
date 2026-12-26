"use client";
import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Check, Loader2, Printer } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Opens every collapsed section, then the browser's print dialog ("Save as PDF"). The button says
 * what is happening: "Preparing…" while the page gets ready, then a check once the dialog closes.
 */
export function PrintButton() {
  const [state, setState] = useState<"idle" | "preparing" | "done">("idle");

  useEffect(() => {
    if (state !== "done") return;
    const t = setTimeout(() => setState("idle"), 2400);
    return () => clearTimeout(t);
  }, [state]);

  function save() {
    setState("preparing");
    document.querySelectorAll("details").forEach((d) => (d.open = true));
    const after = () => {
      setState("done");
      window.removeEventListener("afterprint", after);
    };
    window.addEventListener("afterprint", after);
    // Let the opened sections and fonts settle before the dialog freezes the page.
    setTimeout(() => window.print(), 450);
  }

  const label = state === "preparing" ? "Preparing PDF…" : state === "done" ? "PDF ready" : "Save as PDF";
  const Icon = state === "preparing" ? Loader2 : state === "done" ? Check : Printer;
  return (
    <button
      type="button"
      onClick={save}
      disabled={state === "preparing"}
      aria-live="polite"
      className={cn(
        "no-print inline-flex h-10 items-center gap-2 overflow-hidden rounded-full px-4 text-sm font-semibold text-white shadow-[0_6px_18px_rgb(0_0_0/0.18)] transition duration-200 ease-brand hover:-translate-y-px active:scale-[0.97] motion-reduce:transition-none",
        state === "done" ? "bg-[#1FA98A]" : "bg-[#191A42] hover:bg-[#4048C8]",
      )}
    >
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={state}
          className="inline-flex items-center gap-2"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.2 }}
        >
          <Icon className={cn("h-4 w-4", state === "preparing" && "animate-spin")} />
          {label}
        </motion.span>
      </AnimatePresence>
    </button>
  );
}
