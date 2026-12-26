import type { Metadata } from "next";
import Link from "next/link";
import { TechjaysLockup } from "@/components/brand/logos";
import { DisclaimerBand } from "@/components/layout/disclaimer-band";

export const metadata: Metadata = { title: "Privacy notice · Techjays ValueSight" };

const UPDATED = "December 26, 2026";

// What ValueSight collects and why. Keep in step with what the lookup gathers (n8n workflow) and stores.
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

        <Section title="Sharing a summary">
          If you share a CXO summary, we store the name you enter, the name or email address of the person you share it
          with, and when it was shared and opened. We use this to send the email and so that your Techjays contact knows
          who has seen the business case, not for mailing lists.
        </Section>

        <Section title="Who processes the data">
          Supabase (database), Netlify (hosting), Resend (sending email) and the data providers above, each under their
          own data-processing terms. Data may be processed outside the UK and the EU under standard contractual clauses.
        </Section>

        <Section title="Cookies and tracking">
          ValueSight sets no advertising or analytics cookies. For private links we send you, and summaries shared from
          them, we record when they are first and last opened. If you change numbers on a private link we sent you, the
          changes are saved with that link and your Techjays contact can see them.
        </Section>

        <Section title="How long we keep it">
          Company records and business cases are kept while there is a business relationship, or until you ask us to
          delete them.
        </Section>

        <Section title="Your rights">
          If you are in the UK, the EU or another place with similar laws, you can ask to see, correct or delete data
          about you, object to its use, or complain to your data-protection authority. To make a request, contact
          Techjays through techjays.com.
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
