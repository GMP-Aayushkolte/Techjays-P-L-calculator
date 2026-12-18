"use client";
import { useCallback, useEffect, useState } from "react";
import { cn } from "@/lib/utils";

const PLAY_MS = 2700;

/**
 * The Techjays logo intro, on the first visit in a browser session and on every page reload: the bird
 * rises in, the wordmark and tagline wipe in, a band of Techjays Indigo light sweeps across, then the page
 * fades in underneath.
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
        {/* Built from the supplied lockup image itself (black on light, white on dark), never redrawn:
            the bird, the wordmark and the tagline are three clipped layers of the same artwork. */}
        <div className="intro-lockup">
          <span className="intro-art intro-art-mark" />
          <span className="intro-art intro-art-word" />
          <span className="intro-art intro-art-tagline" />
          <span className="intro-sweep" />
        </div>
        <p className="intro-tag">
          Value<span className="text-accent-ink">Sight</span>
        </p>
      </div>
      <span className="intro-skip">Click or press any key to skip</span>
    </div>
  );
}
