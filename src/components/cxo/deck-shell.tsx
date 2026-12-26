import Link from "next/link";
import { TechjaysLockup } from "@/components/brand/logos";
import { PrintButton } from "./print-button";
import { DisclaimerBand } from "@/components/layout/disclaimer-band";
import { deckFont } from "./cxo-deck";
import { cn } from "@/lib/utils";

/** Page frame for what clients see: logo, company and date on top, privacy notice and disclaimer below. */
export function DeckShell({ company, date, children }: { company: string; date: string; children: React.ReactNode }) {
  return (
    <div className={cn(deckFont.variable, "deck flex min-h-screen flex-col bg-deck-page font-sans text-deck-ink")}>
      {/* The deck is light only: a dark-theme preference from the calculator does not apply here. */}
      <script dangerouslySetInnerHTML={{ __html: "document.documentElement.classList.remove('dark')" }} />
      <header>
        <div className="mx-auto flex max-w-[1240px] flex-wrap items-center gap-4 px-5 pb-2 pt-7 md:px-8">
          <TechjaysLockup tone="light" className="h-11" />
          <div className="ml-auto flex items-center gap-4">
            <span className="text-sm text-deck-ink/70">
              Business case for <strong className="font-semibold text-deck-ink">{company}</strong> · {date}
            </span>
            <PrintButton tone="light" />
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-[1240px] flex-1 space-y-6 px-5 py-6 md:px-8 md:py-8">{children}</main>
      <footer>
        <div className="mx-auto flex max-w-[1240px] flex-wrap items-center justify-between gap-3 px-5 py-4 text-xs text-deck-ink/60 md:px-8">
          <span>Prepared by Techjays for {company} · Confidential</span>
          <Link href="/privacy" className="no-print underline-offset-2 hover:underline">
            Privacy notice
          </Link>
        </div>
        <DisclaimerBand />
      </footer>
    </div>
  );
}
