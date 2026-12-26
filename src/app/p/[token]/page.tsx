import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { openLink } from "@/lib/services/prospect-links";
import { openSavedCase } from "@/lib/saved-case";
import { DeckShell } from "@/components/cxo/deck-shell";
import { ProspectCase } from "@/components/prospect/prospect-case";
import { NoteOpened } from "@/components/prospect/note-opened";
import { prospectBase } from "@/lib/prospect-case";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Your AI business case · Techjays",
  description: "What repetitive work costs today, and what AI could save.",
  robots: { index: false, follow: false },
  // The address is the key to this page: never pass it on to other sites.
  referrer: "no-referrer",
};

/** What a prospect sees: the calculation and the CXO summary for their company, and nothing else in the app. */
export default async function ProspectPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const link = await openLink(createAdminClient(), token);
  const saved = link && openSavedCase(link.saved);
  if (!link || !saved?.figures) notFound();
  const { settings, staffTone, source } = saved.figures;
  const { name, domain, logo_url } = saved.company;

  return (
    <DeckShell company={name} date={saved.date}>
      <NoteOpened token={token} />
      <ProspectCase
        token={token}
        company={{ name, domain, logoUrl: logo_url ?? null }}
        base={prospectBase(source.inputs, source.origins, settings)}
        staffTone={staffTone}
        initialEdits={link.edits}
      />
    </DeckShell>
  );
}
