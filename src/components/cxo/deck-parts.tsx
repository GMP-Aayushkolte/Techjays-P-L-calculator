import type { ReactNode } from "react";
import Image from "next/image";
import type { LucideIcon } from "lucide-react";
import { Reveal } from "@/components/motion/reveal";
import { cn } from "@/lib/utils";

// Pieces of the CXO summary, in the style of the Techjays corporate deck.

/** One "slide": the deck's white canvas with a soft lavender wash, one per printed page. */
export function Slide({ children }: { children: ReactNode }) {
  return <Reveal className="print-break rounded-[28px] bg-deck-slide p-6 md:p-10">{children}</Reveal>;
}

/** The cover's line-by-line build: CSS only, so it runs with the HTML (globals.css, .animate-build). */
export function lineByLine(i: number) {
  return { style: { animationDelay: `${120 + i * 150}ms` } };
}

/** Slide title: bold black, with the deck's blue for the second half. */
export function SlideTitle({ title, kicker }: { title: string; kicker?: string }) {
  return (
    <h2 className="text-[1.75rem] font-bold leading-tight tracking-[-0.015em] text-deck-ink md:text-[2.1rem]">
      {title}
      {kicker && <span className="text-deck-bright">{` ${kicker}`}</span>}
    </h2>
  );
}

export function CoverFact({
  icon: Icon,
  label,
  value,
  note,
  i,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
  note: string;
  i: number;
}) {
  return (
    <div
      {...lineByLine(i)}
      className="animate-build flex items-start gap-4 rounded-[20px] bg-white p-4 shadow-[0_8px_24px_rgb(80_40_140/0.18)] transition-transform duration-300 ease-brand hover:-translate-y-0.5"
    >
      <Icon className="mt-0.5 h-7 w-7 shrink-0 text-deck-navy" strokeWidth={1.8} />
      <div>
        <p className="text-xs font-semibold text-deck-ink/60">{label}</p>
        <p className="font-heading text-lg font-bold leading-tight tnum text-deck-ink">{value}</p>
        <p className="mt-0.5 text-xs leading-snug text-deck-ink/70">{note}</p>
      </div>
    </div>
  );
}

export function Stat({
  icon: Icon,
  value,
  label,
  sub,
  hot,
}: {
  icon: LucideIcon;
  value: string;
  label: string;
  sub: string;
  hot?: boolean;
}) {
  return (
    <div className={cn("rounded-[20px] p-5", hot ? "bg-deck-blue text-white" : "bg-deck-sky text-deck-ink")}>
      <Icon className={cn("h-8 w-8", hot ? "text-white" : "text-deck-blue")} strokeWidth={1.7} />
      <p className="mt-3 font-heading text-[2rem] font-bold leading-none tnum md:text-[2.3rem]">{value}</p>
      <p className="mt-2 text-base font-semibold">{label}</p>
      <p className={cn("mt-1 text-xs leading-snug", hot ? "text-white/80" : "text-deck-ink/70")}>{sub}</p>
    </div>
  );
}

export function NextStep({ icon: Icon, title, children }: { icon: LucideIcon; title: string; children: ReactNode }) {
  return (
    <li className="flex flex-col items-center rounded-[20px] bg-white p-5 text-center shadow-[0_8px_24px_rgb(80_40_140/0.18)]">
      <Icon className="h-10 w-10 text-deck-navy" strokeWidth={1.7} />
      <strong className="mt-3 text-base font-bold leading-tight text-deck-ink">{title}</strong>
      <span className="mt-1.5 text-xs leading-snug text-deck-ink/70">{children}</span>
    </li>
  );
}

/** The Techjays glass ring from the brand deck, half off the edge of a dark panel and behind its cards. */
export function GlassRing({ className }: { className?: string }) {
  return (
    <Image
      src="/brand/techjays-glass-ring.webp"
      alt=""
      width={640}
      height={633}
      aria-hidden
      className={cn("pointer-events-none absolute select-none opacity-95", className)}
    />
  );
}
