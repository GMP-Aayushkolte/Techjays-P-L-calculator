"use client";
import { useEffect, useRef, useState } from "react";
import { MARK_PATHS } from "@/components/brand/logo-paths";

/** After this long without the summary, say so and point back to the calculator. */
const GIVE_UP_MS = 60_000;

/** Messages between the calculator tab and this one (same origin only). */
export const CXO_OPENING = "tj-cxo-opening";
export const CXO_READY = "tj-cxo-ready";

/**
 * The tab "Open CXO summary" opens: it plays the Techjays logo reveal (logo-reveal.ts, three.js, loaded only
 * here) while the calculator saves the summary, and opens the summary as soon as the link arrives. It asks the
 * calculator tab (its opener) for the link when it loads, and the calculator also sends it when the save
 * finishes, so neither side can miss the other. If the save is slower than the reveal, the finished logo stays.
 */
export function CxoOpening() {
  const host = useRef<HTMLDivElement>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [still, setStill] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== window.location.origin) return;
      const d = e.data as { type?: string; url?: unknown } | null;
      if (d?.type === CXO_READY && typeof d.url === "string" && d.url.startsWith("/share/")) setUrl(d.url);
    };
    window.addEventListener("message", onMessage);
    window.opener?.postMessage({ type: CXO_OPENING }, window.location.origin);
    const t = setTimeout(
      () => setProblem((p) => p ?? "This is taking longer than usual. Go back to the calculator and try again."),
      GIVE_UP_MS,
    );
    return () => {
      window.removeEventListener("message", onMessage);
      clearTimeout(t);
    };
  }, []);

  useEffect(() => {
    let reveal: { destroy: () => void } | null = null;
    let live = true;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    import("./logo-reveal")
      .then(({ mountReveal }) => {
        if (live && host.current) reveal = mountReveal(host.current, { reduced });
      })
      // No WebGL (or the script failed to load): show the logo as a still picture instead.
      .catch(() => live && setStill(true));
    return () => {
      live = false;
      reveal?.destroy();
    };
  }, []);

  // The summary is ready: open it straight away, whatever point the reveal has reached.
  useEffect(() => {
    if (url) window.location.replace(url);
  }, [url]);

  return (
    <main className="fixed inset-0 overflow-hidden bg-white text-[#191A42]">
      <div ref={host} className="absolute inset-0" aria-hidden />
      {still && (
        <div className="absolute inset-0 flex items-center justify-center" aria-hidden>
          <svg viewBox="90 72 84 77" className="h-auto w-[min(28vw,160px)]">
            {MARK_PATHS.map((d) => (
              <path key={d} d={d} fill="#6969F6" />
            ))}
          </svg>
        </div>
      )}
      <p
        role="status"
        className="absolute bottom-[12%] left-0 right-0 px-6 text-center font-heading text-sm font-semibold tracking-tight text-[#191A42]/70"
      >
        {problem ?? "Preparing your CXO summary…"}
      </p>
    </main>
  );
}
