import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { openLink } from "@/lib/services/prospect-links";
import { openSavedCase } from "@/lib/saved-case";
import { CalcSteps, Legend } from "@/components/dashboard/outcomes-panels";
import { CxoDeck } from "@/components/cxo/cxo-deck";
import { DeckShell } from "@/components/cxo/deck-shell";
import { ProspectTabs } from "@/components/prospect/prospect-tabs";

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
  const row = await openLink(createAdminClient(), token);
  const saved = row && openSavedCase(row);
  if (!saved?.figures) notFound();
  const { r, settings, staffTone } = saved.figures;
  const { name, domain, logo_url } = saved.company;

  return (
    <DeckShell company={name} date={saved.date}>
      <ProspectTabs
        calculation={
          <div className="space-y-3">
            <h1 className="text-2xl font-bold text-deck-ink">What {name} spends today, and what AI could save</h1>
            <Legend />
            <CalcSteps r={r} staffTone={staffTone} scenario="base" />
          </div>
        }
        summary={<CxoDeck company={name} domain={domain} logoUrl={logo_url ?? null} r={r} settings={settings} />}
      />
    </DeckShell>
  );
}
