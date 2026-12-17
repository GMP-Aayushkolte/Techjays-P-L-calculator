"use client";
import { useCallback, useEffect, useState } from "react";
import { LOGO_VIEWBOX, MARK_PATHS, WORD_PATHS } from "@/components/brand/logo-paths";
import { cn } from "@/lib/utils";

const PLAY_MS = 2300;

/**
 * The Techjays logo intro, on the first visit in a browser session and on every page reload: the bird mark draws itself, the wordmark
 * rises in letter by letter, a light sweeps across, then the page fades in underneath.
 * Pure CSS keyframes (globals.css, "Brand intro"), so it starts with the HTML instead of waiting
 * for JavaScript. A script in the root layout marks <html data-intro="skip"> on repeat visits (other than reloads) and
 * for reduced motion, which hides it before the first paint. Click, tap or any key skips it.
 */
export function BrandIntro() {
  const [on, setOn] = useState(true);
  const [leaving, setLeaving] = useState(false);

  const skip = useCallback(() => {
    setLeaving(true);
    setTimeout(() => setOn(false), 260);
  }, []);

  useEffect(() => {
    if (document.documentElement.dataset.intro === "skip") return setOn(false);
    try {
      sessionStorage.setItem("tj-intro", "1");
    } catch {}
    const t = setTimeout(() => setOn(false), PLAY_MS);
    window.addEventListener("keydown", skip, { once: true });
    return () => {
      clearTimeout(t);
      window.removeEventListener("keydown", skip);
    };
  }, [skip]);

  if (!on) return null;
  return (
    <div className={cn("brand-intro", leaving && "brand-intro-leave")} onClick={skip} aria-hidden>
      <div className="relative w-[min(72vw,440px)]">
        <svg viewBox={LOGO_VIEWBOX} className="h-auto w-full overflow-visible" role="img">
          <g className="intro-mark">
            {MARK_PATHS.map((d, i) => (
              <path key={i} d={d} pathLength={1} style={{ animationDelay: `${i * 120}ms` }} />
            ))}
          </g>
          <g className="intro-word">
            {WORD_PATHS.map((d, i) => (
              <path key={i} d={d} style={{ animationDelay: `${650 + i * 45}ms` }} />
            ))}
          </g>
        </svg>
        <span className="intro-sweep" />
        <p className="intro-tag">ValueSight · Prospect lookup &amp; ROI calculator</p>
      </div>
      <span className="intro-skip">Click or press any key to skip</span>
    </div>
  );
}
