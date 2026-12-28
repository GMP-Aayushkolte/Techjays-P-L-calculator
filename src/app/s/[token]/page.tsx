import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CxoDeck } from "@/components/cxo/cxo-deck";
import { DeckShell } from "@/components/cxo/deck-shell";
import { NoteOpened } from "@/components/prospect/note-opened";
import { ShareBar } from "@/components/prospect/share-bar";
import { prospectBase, prospectResult } from "@/lib/prospect-case";
import { openSavedCase } from "@/lib/saved-case";
import { openShare } from "@/lib/services/prospect-shares";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "AI business case · Techjays",
  description: "What repetitive work costs today, and what AI could save.",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

/** What a prospect's colleague sees: the CXO summary only, with the numbers as they were when it was shared. */
export default async function SharedSummaryPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const share = await openShare(createAdminClient(), token);
  const saved = share && openSavedCase(share.saved);
  if (!share || !saved?.figures) notFound();
  const { source, settings: original, staffTone, changed } = saved.figures;
  const { r, settings } = prospectResult(prospectBase(source.inputs, source.origins, original), share.edits);
  // Staff numbers the prospect typed in are their company's own data to a colleague.
  const tones = {
    ...staffTone,
    ...Object.fromEntries(Object.keys(share.edits.inputs).map((k) => [k, "prospect" as const])),
  };
  const { name, domain, logo_url } = saved.company;

  return (
    <DeckShell company={name} date={saved.date}>
      <NoteOpened token={token} />
      <p className="text-sm text-deck-ink/70">
        Shared by <strong className="font-semibold text-deck-ink">{share.sender}</strong>
      </p>
      <ShareBar token={token} />
      <CxoDeck
        company={name}
        domain={domain}
        logoUrl={logo_url ?? null}
        r={r}
        settings={settings}
        staffTone={tones}
        changed={changed.filter((k) => !(k in share.edits.settings))}
      />
    </DeckShell>
  );
}
