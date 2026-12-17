"use client";
import { useEffect, useRef, useState } from "react";

/** Seconds into the animation when the Techjays mark has formed: the summary never interrupts it before. */
const FORMED_AT = 4.2;
/** After this long without the summary, say so and point back to the calculator. */
const GIVE_UP_MS = 60_000;

/** Messages between the calculator tab and this one (same origin only). */
export const CXO_OPENING = "tj-cxo-opening";
export const CXO_READY = "tj-cxo-ready";

/**
 * Plays the Techjays mark animation in the new tab while the calculator saves the CXO summary, then moves on
 * to the summary. It asks the calculator tab (its opener) for the summary link as soon as it loads, and the
 * calculator also sends the link when the save finishes, so neither side can miss the other. The summary opens
 * once the link is in and the mark has formed; if the save is slower, the animation holds on the final mark.
 */
export function CxoOpening() {
  const video = useRef<HTMLVideoElement>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [formed, setFormed] = useState(false);
  const [ended, setEnded] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== window.location.origin) return;
      const d = e.data as { type?: string; url?: unknown } | null;
      if (d?.type === CXO_READY && typeof d.url === "string" && d.url.startsWith("/share/")) setUrl(d.url);
    };
    window.addEventListener("message", onMessage);
    window.opener?.postMessage({ type: CXO_OPENING }, window.location.origin);
    // Reduced motion: no animation, the final mark is shown and the summary opens as soon as it is ready.
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) setFormed(true);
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
    if (url && formed) window.location.replace(url);
  }, [url, formed]);

  return (
    <main className="fixed inset-0 flex flex-col items-center justify-center bg-white text-[#191A42]">
      <video
        ref={video}
        className="h-full w-full object-cover motion-reduce:hidden"
        autoPlay
        muted
        playsInline
        preload="auto"
        poster="/brand/cxo-intro-end.webp"
        aria-hidden
        onTimeUpdate={(e) => e.currentTarget.currentTime >= FORMED_AT && setFormed(true)}
        onEnded={() => {
          setFormed(true);
          setEnded(true);
        }}
        // A browser that will not play it (or fails to load it) just shows the final mark.
        onError={() => setFormed(true)}
      >
        <source src="/brand/cxo-intro.webm" type="video/webm" />
        <source src="/brand/cxo-intro.mp4" type="video/mp4" />
      </video>
      {/* eslint-disable-next-line @next/next/no-img-element -- a fixed brand frame, shown only for reduced motion */}
      <img
        src="/brand/cxo-intro-end.webp"
        alt=""
        aria-hidden
        className="hidden h-full w-full object-cover motion-reduce:block"
      />
      <p
        role="status"
        className="absolute bottom-[14%] left-0 right-0 px-6 text-center font-heading text-sm font-semibold tracking-tight text-[#191A42]/70"
      >
        {problem ?? (ended || formed ? "Preparing your CXO summary…" : " ")}
      </p>
    </main>
  );
}
