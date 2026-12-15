/* eslint-disable @next/next/no-img-element */
import { cn } from "@/lib/utils";

// Official TechJays logo files from techjays.com (/images/logos/techjays-white.svg and
// techjays-black.svg), used unchanged: black on light backgrounds, white on dark ones.
// "navy" is the older recoloured file, kept only for the CXO deck's slide styling.
export function TechJaysLogo({ variant = "white", className }: { variant?: "white" | "dark" | "black"; className?: string }) {
  const src = variant === "white" ? "/brand/techjays-white.svg" : variant === "black" ? "/brand/techjays-black.svg" : "/brand/techjays-dark.svg";
  return (
    <img
      src={src}
      alt="TechJays"
      className={cn("h-6 w-auto", className)}
    />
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
    <span className={cn("inline-flex items-center gap-2 text-[11px] font-medium uppercase tracking-[0.14em]", className)}>
      <span className={tone === "light" ? "text-white/70" : "text-ink-muted"}>Powered by</span>
      <DrgLogo tone={tone} />
    </span>
  );
}
