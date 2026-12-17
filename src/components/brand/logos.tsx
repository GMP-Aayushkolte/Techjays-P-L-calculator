/* eslint-disable @next/next/no-img-element */
import { cn } from "@/lib/utils";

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
