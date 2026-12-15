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
export function useCountUp(target: number | null, { first = 900, change = 450 } = {}) {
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
export function Flash({ value, children, className }: { value: string | number; children: ReactNode; className?: string }) {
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

/** Fades a block up into place, `i` steps after the page opens. */
export function rise(i: number): { className: string; style: CSSProperties } {
  return { className: "animate-rise", style: { animationDelay: `${Math.min(i, 12) * 70}ms` } };
}
