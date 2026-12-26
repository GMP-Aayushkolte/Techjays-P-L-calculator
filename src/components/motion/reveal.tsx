"use client";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { DUR, EASE, RISE } from "./tokens";

/**
 * Motion follows the visitor's "reduce motion" setting everywhere: transforms are dropped and only
 * opacity remains. Wraps the whole app once.
 */
export function MotionProvider({ children }: { children: ReactNode }) {
  return (
    <MotionConfig reducedMotion="user" transition={{ duration: DUR.base, ease: EASE }}>
      {children}
    </MotionConfig>
  );
}

/**
 * Fades a section up into place the first time it scrolls into view.
 * Content is always in the HTML: print and no-JS readers see it without waiting.
 */
export function Reveal({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <motion.section
      className={cn("print:!transform-none print:!opacity-100", className)}
      initial={{ opacity: 0, y: RISE }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.12, margin: "0px 0px -40px 0px" }}
      transition={{ duration: DUR.base, ease: EASE }}
    >
      {children}
    </motion.section>
  );
}

/**
 * Swaps one view for another with a short cross-fade and slide: search → working → results.
 * `id` names the view that is showing.
 */
export function ViewSwap({ id, children }: { id: string; children: ReactNode }) {
  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={id}
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -6 }}
        transition={{ duration: DUR.base * 0.7, ease: EASE }}
      >
        {children}
      </motion.div>
    </AnimatePresence>
  );
}

/**
 * A bar that grows from the left to `value` (0 to 1) and glides to each new value after an edit.
 * Uses scaleX, not width, so it never triggers layout and stays at 60 fps on phones.
 */
export function Bar({
  value,
  className,
  trackClassName,
}: {
  value: number;
  className?: string;
  trackClassName?: string;
}) {
  const v = Math.max(0, Math.min(1, Number.isFinite(value) ? value : 0));
  return (
    <div className={cn("h-2 overflow-hidden rounded-full bg-tile", trackClassName)}>
      <motion.div
        className={cn("h-full origin-left rounded-full bg-accent", className)}
        initial={{ scaleX: 0 }}
        animate={{ scaleX: v }}
        transition={{ duration: DUR.slow, ease: EASE }}
        style={{ width: "100%" }}
      />
    </div>
  );
}
