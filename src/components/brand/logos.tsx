/* eslint-disable @next/next/no-img-element */
import { cn } from "@/lib/utils";

// Official TechJays logo files from techjays.com (/images/logos/techjays-white.svg,
// and techjays-black.svg recoloured to TechJays navy for light backgrounds).
export function TechJaysLogo({ variant = "white", className }: { variant?: "white" | "dark"; className?: string }) {
  return (
    <img
      src={variant === "white" ? "/brand/techjays-white.svg" : "/brand/techjays-dark.svg"}
      alt="TechJays"
      className={cn("h-6 w-auto", className)}
    />
  );
}

/** "Powered by DRG": one of the only two places the DRG gradient may appear. */
export function PoweredByDrg({ tone = "light", className }: { tone?: "light" | "dark"; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2 text-[11px] font-medium uppercase tracking-[0.14em]", className)}>
      <span className={tone === "light" ? "text-white/70" : "text-ink-muted"}>Powered by</span>
      <img src="/brand/drg-logo-gradient.svg" alt="Dollar Revenue Group" className="h-4 w-auto" />
    </span>
  );
}
