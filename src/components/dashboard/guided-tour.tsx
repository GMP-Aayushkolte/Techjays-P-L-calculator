"use client";
import { useCallback, useEffect, useLayoutEffect, useState } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";

/** A stop points at the first element marked data-tour="<target>". */
export interface TourStep {
  target: string;
  title: string;
  text: string;
  /** Wider than a phone, with what matters on the right: slide it to its end. */
  showEnd?: boolean;
}

const DASHBOARD_STEPS: TourStep[] = [
  {
    target: "company",
    title: "The prospect",
    text: "Logo, name and website from the lookup. Refresh pulls the latest company data.",
  },
  {
    target: "facts",
    title: "Starting facts",
    text: "Company size and the other facts the case is built on. Click any coloured number to change it.",
  },
  {
    target: "spend",
    title: "What they're spending today",
    text: "Each area's cost today, largest first. Press Calculate to see every step behind a figure.",
  },
  {
    target: "cxo",
    title: "Open CXO summary",
    text: "The one-page case for the executive: cost today, what AI saves and where to start. It opens in a new tab.",
  },
];

const PAD = 8;

/**
 * A short, skippable tour of the page: the dashboard, or the steps it is given. It starts by itself once per
 * browser (after the logo intro) and can be replayed with startTour(). Esc or Skip ends it; the arrow keys move
 * between stops.
 */
export function GuidedTour({
  steps = DASHBOARD_STEPS,
  seenKey = "tj-tour",
  finish,
}: {
  /** Keep the same array between renders. */
  steps?: TourStep[];
  /** Remembers in this browser that the tour was shown. */
  seenKey?: string;
  /** The last stop's button, when it does more than close the tour. */
  finish?: { label: string; run: () => void };
}) {
  const [step, setStep] = useState<number | null>(null);
  const [rect, setRect] = useState<DOMRect | null>(null);

  const end = useCallback(() => {
    setStep(null);
    try {
      localStorage.setItem(seenKey, "1");
    } catch {}
  }, [seenKey]);

  // First visit: wait for the logo intro to finish, then start.
  useEffect(() => {
    let seen = true;
    try {
      seen = !!localStorage.getItem(seenKey);
    } catch {}
    const replay = () => setStep(0);
    window.addEventListener("tj-tour", replay);
    let t: ReturnType<typeof setTimeout> | undefined;
    if (!seen) {
      const wait = () => {
        t = setTimeout(document.querySelector(".brand-intro") ? wait : () => setStep(0), 400);
      };
      wait();
    }
    return () => {
      clearTimeout(t);
      window.removeEventListener("tj-tour", replay);
    };
  }, [seenKey]);

  // Keep the highlight on the current stop while the page scrolls or resizes.
  useLayoutEffect(() => {
    if (step == null) return;
    const el = document.querySelector<HTMLElement>(`[data-tour="${steps[step].target}"]`);
    if (!el) {
      if (step < steps.length - 1) setStep(step + 1);
      else end();
      return;
    }
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollIntoView({
      block: "center",
      inline: steps[step].showEnd ? "end" : "nearest",
      behavior: reduce ? "auto" : "smooth",
    });
    const update = () => setRect(el.getBoundingClientRect());
    update();
    window.addEventListener("scroll", update, true);
    window.addEventListener("resize", update);
    const keys = (e: KeyboardEvent) => {
      if (e.key === "Escape") end();
      if (e.key === "ArrowRight") setStep((s) => (s != null && s < steps.length - 1 ? s + 1 : s));
      if (e.key === "ArrowLeft") setStep((s) => (s ? s - 1 : s));
    };
    window.addEventListener("keydown", keys);
    return () => {
      window.removeEventListener("scroll", update, true);
      window.removeEventListener("resize", update);
      window.removeEventListener("keydown", keys);
    };
  }, [step, steps, end]);

  if (step == null || !rect) return null;
  const s = steps[step];
  const last = step === steps.length - 1;
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const width = Math.min(340, vw - 24);
  // Below the target when there's room, else above it; kept inside the screen.
  const below = rect.bottom + PAD + 190 < vh || rect.top < 220;
  const top = below ? Math.min(rect.bottom + PAD + 10, vh - 200) : undefined;
  const bottom = below ? undefined : vh - rect.top + PAD + 10;
  const left = Math.max(12, Math.min(rect.left + rect.width / 2 - width / 2, vw - width - 12));

  return createPortal(
    <div className="no-print fixed inset-0 z-[90]" role="dialog" aria-modal="true" aria-labelledby="tour-title">
      {/* Clicking the dimmed page ends the tour. */}
      <div className="absolute inset-0" onClick={end} />
      <div
        aria-hidden
        className="pointer-events-none absolute rounded-card ring-2 ring-[#6872FF]"
        style={{
          top: rect.top - PAD,
          left: rect.left - PAD,
          width: rect.width + PAD * 2,
          height: rect.height + PAD * 2,
          boxShadow: "0 0 0 9999px rgba(18,18,18,0.55)",
        }}
      />
      <div
        className="absolute rounded-card border border-line bg-card p-4 shadow-xl animate-rise"
        style={{ top, bottom, left, width }}
        key={step}
      >
        <div className="flex items-start justify-between gap-3">
          <p className="font-mono text-[10.5px] font-medium uppercase tracking-[0.14em] text-accent-ink">
            Step {step + 1} of {steps.length}
          </p>
          <button type="button" onClick={end} aria-label="Close the tour" className="text-ink-muted hover:text-ink">
            <X className="h-4 w-4" />
          </button>
        </div>
        <h2 id="tour-title" className="mt-1 font-heading text-lg font-bold text-ink">
          {s.title}
        </h2>
        <p className="mt-1 text-sm text-ink-muted">{s.text}</p>
        <div className="mt-3.5 flex items-center gap-2">
          <button type="button" onClick={end} className="text-xs font-semibold text-ink-muted hover:text-ink">
            Skip tour
          </button>
          <div className="ml-auto flex gap-2">
            {step > 0 && (
              <Button variant="outline" size="sm" onClick={() => setStep(step - 1)}>
                Back
              </Button>
            )}
            <Button
              size="sm"
              autoFocus
              onClick={() => {
                if (!last) return setStep(step + 1);
                end();
                finish?.run();
              }}
            >
              {last ? (finish?.label ?? "Done") : "Next"}
            </Button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}

/** Replays the page's tour (the "Tour" links). */
export function startTour() {
  window.dispatchEvent(new Event("tj-tour"));
}
