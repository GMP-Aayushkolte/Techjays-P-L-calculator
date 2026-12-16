/* eslint-disable @next/next/no-img-element */
import { cn } from "@/lib/utils";

// Official Techjays logo files, used unchanged (Brand Guidelines 2026: "always place the supplied file"):
// black on light backgrounds, white on dark ones.
export function TechJaysLogo({ variant = "white", className }: { variant?: "white" | "dark" | "black"; className?: string }) {
  const src = variant === "white" ? "/brand/techjays-white.svg" : variant === "black" ? "/brand/techjays-black.svg" : "/brand/techjays-dark.svg";
  return (
    <img
      src={src}
      alt="Techjays"
      className={cn("h-6 w-auto", className)}
    />
  );
}

/**
 * The supplied logo + tagline lockup ("The AI Reimagination Company"), never retyped: black on light,
 * white on dark. tone="auto" follows the theme; "light" stays black (the CXO summary is light only).
 */
export function TechjaysLockup({ tone = "auto", className }: { tone?: "auto" | "light"; className?: string }) {
  const img = (src: string, extra: string) => (
    <img src={src} alt="Techjays, The AI Reimagination Company" className={cn("h-10 w-auto", extra, className)} />
  );
  if (tone === "light") return img("/brand/techjays-tagline-black.png", "");
  return (
    <>
      {img("/brand/techjays-tagline-black.png", "dark:hidden")}
      {img("/brand/techjays-tagline-white.png", "hidden dark:block")}
    </>
  );
}

/** The official DRG wordmark: gradient on dark backgrounds, black on light ones (white in dark theme). */
export function DrgLogo({ tone = "light", className }: { tone?: "light" | "dark"; className?: string }) {
  if (tone === "light") return <img src="/brand/drg-logo-gradient.png" alt="Dollar Revenue Group" className={cn("h-5 w-auto", className)} />;
  return (
    <>
      <img src="/brand/drg-logo-black.png" alt="Dollar Revenue Group" className={cn("h-5 w-auto dark:hidden", className)} />
      <img src="/brand/drg-logo-gradient.png" alt="Dollar Revenue Group" className={cn("hidden h-5 w-auto dark:block", className)} />
    </>
  );
}

/** "Powered by DRG" with the DRG logo. */
export function PoweredByDrg({ tone = "light", className }: { tone?: "light" | "dark"; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2 font-mono text-[11px] font-medium uppercase tracking-[0.14em]", className)}>
      <span className={tone === "light" ? "text-white/70" : "text-ink-muted"}>Powered by</span>
      <DrgLogo tone={tone} />
    </span>
  );
}
