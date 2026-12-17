"use client";
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";

const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;
const reduced = () => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
const ease = (t: number) => 1 - Math.pow(1 - t, 3);

/**
 * A number that counts up from 0 when it first appears and rolls to each new value after an edit.
 * Server and first client render show the final value, so there is no hydration mismatch and no
 * motion for print or reduced-motion users.
 */
function useCountUp(target: number | null, { first = 900, change = 450 } = {}) {
  const [shown, setShown] = useState(target);
  const from = useRef<number | null>(null);
  const raf = useRef(0);
  useIsoLayoutEffect(() => {
    if (target == null || !Number.isFinite(target) || reduced()) {
      setShown(target);
      from.current = target;
      return;
    }
    const start = from.current ?? 0;
    const duration = from.current == null ? first : change;
    from.current = target;
    if (start === target) return setShown(target);
    const t0 = performance.now();
    cancelAnimationFrame(raf.current);
    const tick = (now: number) => {
      const t = Math.min(1, (now - t0) / duration);
      setShown(start + (target - start) * ease(t));
      if (t < 1) raf.current = requestAnimationFrame(tick);
    };
    setShown(start);
    raf.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf.current);
  }, [target]);
  return shown;
}

/** Formats a counting number; `format` gets the in-between values too. */
export function CountUp({ value, format }: { value: number | null; format: (v: number | null) => string }) {
  const v = useCountUp(value);
  // The server HTML holds the final value; keep it invisible until the count starts, so it never
  // flashes the answer, drops to $0, then counts up again.
  const [ready, setReady] = useState(false);
  useIsoLayoutEffect(() => setReady(true), []);
  return (
    <span className="transition-opacity duration-150" style={{ opacity: ready ? 1 : 0 }}>
      {format(v)}
    </span>
  );
}

/** A soft highlight behind a value each time it changes (never on first render). */
export function Flash({
  value,
  children,
  className,
}: {
  value: string | number;
  children: ReactNode;
  className?: string;
}) {
  const prev = useRef(value);
  const [n, setN] = useState(0);
  useEffect(() => {
    if (prev.current !== value) {
      prev.current = value;
      setN((x) => x + 1);
    }
  }, [value]);
  return (
    <span key={n} className={n ? `value-flash ${className ?? ""}` : className}>
      {children}
    </span>
  );
}

/**
 * A headline number that briefly pops and rings in the accent colour when its value changes, so viewers on
 * a live call see what moved. Never on first render; off for reduced motion.
 */
export function Pulse({ value, children }: { value: number | string | null; children: ReactNode }) {
  const prev = useRef(value);
  const [n, setN] = useState(0);
  useEffect(() => {
    if (prev.current !== value) {
      prev.current = value;
      setN((x) => x + 1);
    }
  }, [value]);
  return (
    <span key={n} className={n ? "value-pulse inline-block rounded-lg" : "inline-block"}>
      {children}
    </span>
  );
}

/** Fades a block up into place, `i` steps after the page opens. */
export function rise(i: number): { className: string; style: CSSProperties } {
  return { className: "animate-rise", style: { animationDelay: `${Math.min(i, 12) * 70}ms` } };
}

/** A whole number that counts up; safe to use from server components (no function props). */
export function CountInt({ value }: { value: number }) {
  const v = useCountUp(value, { first: 1100 });
  const [ready, setReady] = useState(false);
  useIsoLayoutEffect(() => setReady(true), []);
  return (
    <span className="transition-opacity duration-150" style={{ opacity: ready ? 1 : 0 }}>
      {Math.round(v ?? 0).toLocaleString("en-US")}
    </span>
  );
}

/**
 * Steps that tick off one by one while something loads. It never claims to be finished: the last
 * step keeps its spinner until the page replaces it.
 */
export function StepProgress({ steps, every = 900 }: { steps: string[]; every?: number }) {
  const [done, setDone] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setDone((d) => Math.min(d + 1, steps.length - 1)), every);
    return () => clearInterval(t);
  }, [steps.length, every]);
  return (
    <ol className="space-y-2.5">
      {steps.map((s, i) => {
        const state = i < done ? "done" : i === done ? "now" : "next";
        return (
          <li
            key={s}
            className={`flex items-center gap-3 text-sm transition-colors duration-300 ${state === "next" ? "text-ink-muted/60" : "text-ink"}`}
          >
            <span className="relative flex h-5 w-5 shrink-0 items-center justify-center">
              {state === "done" ? (
                <span className="animate-pop flex h-5 w-5 items-center justify-center rounded-full bg-accent text-[11px] font-bold text-on-accent">
                  ✓
                </span>
              ) : state === "now" ? (
                <span className="h-5 w-5 animate-spin rounded-full border-2 border-line border-t-accent" />
              ) : (
                <span className="h-2 w-2 rounded-full bg-line" />
              )}
            </span>
            <span className={state === "now" ? "font-semibold" : undefined}>{s}</span>
          </li>
        );
      })}
    </ol>
  );
}

/** A thin bar that keeps moving while we wait, without pretending to know how long is left. */
export function WorkingBar() {
  return (
    <div className="h-1 w-full overflow-hidden rounded-full bg-line">
      <div className="animate-working h-full w-1/3 rounded-full bg-accent" />
    </div>
  );
}
