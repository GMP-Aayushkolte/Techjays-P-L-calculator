"use client";
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { usePathname, useRouter } from "next/navigation";
import { MARK_PATHS } from "@/components/brand/logo-paths";
import { cn } from "@/lib/utils";

/** Messages between the calculator tab and the opening tab (same origin only). */
export const CXO_OPENING = "tj-cxo-opening"; // tab → calculator: loaded, send me the news
export const CXO_RETRY = "tj-cxo-retry"; // tab → calculator: the save failed, try it again
export const CXO_READY = "tj-cxo-ready"; // calculator → tab: saved, here is the summary link
export const CXO_FAILED = "tj-cxo-failed"; // calculator → tab: the save failed

const OPENING_PATH = "/cxo-opening";
/** Reveal: the layer fades off the rendered summary (matches .op-leaving in globals.css). */
const LEAVE_MS = 450;
const LEAVE_REDUCED_MS = 200;
/** Say so when the save is slower than usual, and give up (with a retry) after a minute. */
const SLOW_MS = 8_000;
const GIVE_UP_MS = 60_000;

const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

/** The bird mark's pieces in the order they arrive (body, upper wing, lower wing) and where each comes from. */
const PIECES = [
  { d: MARK_PATHS[2], from: { "--dx": "0px", "--dy": "14px", "--r": "-6deg", "--d": "0ms" } },
  { d: MARK_PATHS[0], from: { "--dx": "-14px", "--dy": "-8px", "--r": "-8deg", "--d": "90ms" } },
  { d: MARK_PATHS[1], from: { "--dx": "14px", "--dy": "10px", "--r": "8deg", "--d": "180ms" } },
] as const;

/** Entrance delays (ms) of the summary card's parts: header, three figures, four rows, 80 ms apart. */
const at = (ms: number) => ({ "--d": `${ms}ms` }) as CSSProperties;
const ROWS = [52, 40, 58, 34];

type Problem = { message: string; canRetry: boolean };

/**
 * The opening animation of the CXO summary, in the tab "Open CXO summary" opens: the Techjays mark forms,
 * the summary card assembles under it, a calm loop runs while the save is still going, and as soon as the
 * calculator sends the summary link the summary loads underneath and this layer fades off it. Never adds
 * waiting time: the summary opens the moment it is saved, whatever stage the animation is at.
 *
 * The timeline is CSS (globals.css, "CXO opening"), so it starts with the first paint, before JavaScript.
 * Vector shapes only (the real logo paths), animated with transform and opacity, so it stays sharp and at
 * 60 fps on any screen. It lives in the (deck) layout so it survives the move to the summary page.
 */
export function CxoOpeningLayer() {
  const pathname = usePathname();
  const router = useRouter();
  const [active] = useState(() => pathname === OPENING_PATH);
  const [dark, setDark] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [slow, setSlow] = useState(false);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [leaving, setLeaving] = useState(false);
  const [gone, setGone] = useState(false);
  const going = useRef(false);

  // Keep the calculator's theme for the animation, even after the (light only) summary takes over the page.
  useIsoLayoutEffect(() => setDark(document.documentElement.classList.contains("dark")), []);

  useEffect(() => {
    if (!active) return;
    const opener = (): Window | null => (window.opener && !window.opener.closed ? window.opener : null);
    const fail = (message: string, canRetry = Boolean(opener())) => setProblem({ message, canRetry });
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== window.location.origin || going.current) return;
      const d = e.data as { type?: string; url?: unknown; message?: unknown } | null;
      if (d?.type === CXO_READY && typeof d.url === "string" && d.url.startsWith("/share/")) {
        going.current = true;
        setProblem(null);
        // The summary is light only; the animation keeps its own colours (see `dark`).
        document.documentElement.classList.remove("dark");
        router.replace(d.url);
      } else if (d?.type === CXO_FAILED) {
        fail(typeof d.message === "string" && d.message ? d.message : "Your inputs in the calculator are safe.");
      }
    };
    window.addEventListener("message", onMessage);
    if (opener()) opener()!.postMessage({ type: CXO_OPENING }, window.location.origin);
    else fail("Open the CXO summary from the calculator.", false);
    return () => window.removeEventListener("message", onMessage);
  }, [active, router]);

  // Each attempt: say so when it is slow, and stop waiting after a minute.
  useEffect(() => {
    if (!active || problem) return;
    setSlow(false);
    const s = setTimeout(() => setSlow(true), SLOW_MS);
    const g = setTimeout(() => {
      if (going.current) return;
      setProblem({
        message: "This is taking longer than usual. Your inputs in the calculator are safe.",
        canRetry: Boolean(window.opener && !window.opener.closed),
      });
    }, GIVE_UP_MS);
    return () => {
      clearTimeout(s);
      clearTimeout(g);
    };
  }, [active, attempt, problem]);

  // The summary has rendered underneath: fade this layer off it.
  useEffect(() => {
    if (!active || pathname === OPENING_PATH) return;
    setLeaving(true);
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const t = setTimeout(() => setGone(true), reduce ? LEAVE_REDUCED_MS : LEAVE_MS);
    return () => clearTimeout(t);
  }, [active, pathname]);

  if (!active || gone) return null;

  const retry = () => {
    window.opener?.postMessage({ type: CXO_RETRY }, window.location.origin);
    setProblem(null);
    setAttempt((a) => a + 1);
  };
  const close = () => {
    window.close();
    // Browsers only let a page close a tab a script opened; otherwise go back to the calculator here.
    setTimeout(() => window.opener?.focus(), 100);
  };

  const line = problem
    ? null
    : slow
      ? "Still working. Larger companies take a little longer."
      : attempt > 0
        ? "Trying again…"
        : null;

  return (
    <div
      className={cn("op-root", dark && "op-dark", leaving && "op-leaving", problem && "op-failed")}
      aria-busy={!problem}
    >
      <div className="op-stage">
        <div className="op-mark" aria-hidden>
          <svg viewBox="90 72 84 77" className="h-full w-full overflow-visible">
            <defs>
              <clipPath id="op-clip">
                {MARK_PATHS.map((d) => (
                  <path key={d} d={d} />
                ))}
              </clipPath>
              <linearGradient id="op-glint-fill" x1="0" x2="1" y1="0" y2="0" gradientTransform="rotate(18 0.5 0.5)">
                <stop offset="0" stopColor="#fff" stopOpacity="0" />
                <stop offset="0.5" stopColor="#fff" stopOpacity="0.6" />
                <stop offset="1" stopColor="#fff" stopOpacity="0" />
              </linearGradient>
            </defs>
            {PIECES.map((p) => (
              <path key={p.d} d={p.d} className="op-piece" style={p.from as CSSProperties} />
            ))}
            <g clipPath="url(#op-clip)">
              <rect className="op-glint" x="62" y="60" width="26" height="100" fill="url(#op-glint-fill)" />
            </g>
          </svg>
        </div>

        <div className="op-body">
          <div className="op-card" aria-hidden>
            <div className="op-card-head op-i" style={at(980)}>
              <span className="op-dot" />
              <span className="op-bar" style={{ width: "46%" }} />
              <span className="op-bar op-bar-soft ml-auto" style={{ width: "22%" }} />
            </div>
            <div className="op-tiles">
              {[1060, 1140, 1220].map((ms, i) => (
                <div key={ms} className="op-tile op-i" style={at(ms)}>
                  <span className="op-bar op-bar-soft" style={{ width: "55%" }} />
                  <span className={cn("op-figure", i === 0 && "op-figure-hero")} style={{ width: `${72 - i * 8}%` }} />
                </div>
              ))}
            </div>
            <div className="op-rows">
              {ROWS.map((w, i) => (
                <div key={w} className="op-row op-i" style={at(1300 + i * 80)}>
                  <span className="op-bar op-bar-soft" style={{ width: `${w}%` }} />
                  <span className="op-bar op-bar-accent" style={{ width: "16%" }} />
                </div>
              ))}
            </div>
            <span className="op-shimmer" />
          </div>
          <div className="op-progress" aria-hidden>
            <span />
          </div>

          <div className="op-status">
            <p role="status" aria-live="polite" className="sr-only">
              {problem ? `We couldn't prepare the summary. ${problem.message}` : (line ?? "Preparing your CXO summary")}
            </p>
            {problem ? (
              <div className="op-error">
                <p className="font-heading text-[17px] font-semibold tracking-tight">
                  We couldn&apos;t prepare the summary
                </p>
                <p className="op-muted mt-1 text-sm">{problem.message}</p>
                <div className="mt-4 flex flex-wrap justify-center gap-2.5">
                  {problem.canRetry && (
                    <button type="button" className="op-btn op-btn-primary" onClick={retry}>
                      Try again
                    </button>
                  )}
                  <button type="button" className="op-btn" onClick={close}>
                    {problem.canRetry ? "Back to the calculator" : "Close"}
                  </button>
                </div>
              </div>
            ) : line ? (
              <p key={line} className="op-line op-line-now" aria-hidden>
                {line}
              </p>
            ) : (
              <>
                <p className="op-line op-line-a" aria-hidden>
                  Gathering the numbers
                </p>
                <p className="op-line op-line-b" aria-hidden>
                  Building your CXO summary
                </p>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
