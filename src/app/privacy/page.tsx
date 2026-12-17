import type { Metadata } from "next";
import Link from "next/link";
import { TechjaysLockup } from "@/components/brand/logos";
import { DisclaimerBand } from "@/components/layout/disclaimer-band";

export const metadata: Metadata = { title: "Privacy notice · Techjays ValueSight" };

const UPDATED = "December 17, 2026";

// What ValueSight collects and why. Keep in step with src/lib/services/analytics.ts and hubspot.ts.
export default function PrivacyPage() {
  return (
    <div className="flex min-h-screen flex-col bg-bg text-ink">
      <header className="mx-auto flex w-full max-w-3xl items-center justify-between px-5 pt-8">
        <Link href="/" aria-label="Techjays ValueSight home">
          <TechjaysLockup className="h-10" />
        </Link>
      </header>
      <main className="mx-auto w-full max-w-3xl flex-1 space-y-6 px-5 py-10 text-[15px] leading-relaxed">
        <div>
          <p className="section-label">Privacy notice</p>
          <h1 className="mt-2 font-heading text-3xl font-bold">How ValueSight uses data</h1>
          <p className="mt-1 text-sm text-ink-muted">Last updated {UPDATED}</p>
        </div>

        <Section title="Who we are">
          ValueSight is a Techjays tool that estimates what repetitive work costs a company today and what AI could
          save. Techjays is the controller of the data described here.
        </Section>

        <Section title="Company and business-contact data">
          When a Techjays team member looks up a company, ValueSight gathers business information about it from data
          providers (Apollo, Clay and MoltSets): company size, location, industry, logo, and the job titles and public
          professional profiles of its staff, which are counted per department. This is used only to estimate the
          figures in the business case.
        </Section>

        <Section title="Usage of the calculator and the CXO summary">
          <p>
            To understand which business cases are useful, ValueSight records when a calculator or a CXO summary is
            opened, saved, shared or emailed, and how long it stays open. It records the event and its time, and which
            calculator or summary it concerns.
          </p>
          <p className="mt-2">
            It does <strong>not</strong> use cookies, advertising trackers or browser fingerprinting, and it does not
            store IP addresses. If your browser sends a Do Not Track or Global Privacy Control signal, nothing is
            recorded for your visit.
          </p>
        </Section>

        <Section title="Sending a summary to a colleague">
          When someone uses &ldquo;Send to a colleague&rdquo;, the recipient&apos;s email address, and the sender&apos;s
          name if given, are stored with the summary and used to send one email with the link from Techjays sales
          support. The address is not added to any mailing list.
        </Section>

        <Section title="Our CRM">
          Techjays may record the figures in a business case, the inputs used, and the activity above (for example,
          &ldquo;CXO summary emailed to …&rdquo;) on the matching company or contact in its CRM (HubSpot), so that our
          sales team can follow up. The legal basis is Techjays&apos; legitimate interest in business-to-business sales;
          you can object at any time.
        </Section>

        <Section title="Who processes the data">
          Supabase (database), Netlify (hosting), HubSpot (CRM), Resend (email delivery) and the data providers above,
          each under their own data-processing terms. Data may be processed outside the UK and the EU under standard
          contractual clauses.
        </Section>

        <Section title="How long we keep it">
          Usage records are deleted after 13 months. Business cases and CRM records are kept while there is a business
          relationship, or until you ask us to delete them.
        </Section>

        <Section title="Your rights">
          If you are in the UK, the EU or another place with similar laws, you can ask to see, correct or delete data
          about you, object to its use, or complain to your data-protection authority. To make a request, contact
          Techjays through techjays.com or reply to the email you received.
        </Section>
      </main>
      <DisclaimerBand />
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-card border border-line bg-card p-5 md:p-6">
      <h2 className="font-heading text-lg font-bold">{title}</h2>
      <div className="mt-2 text-ink/85">{children}</div>
    </section>
  );
}
