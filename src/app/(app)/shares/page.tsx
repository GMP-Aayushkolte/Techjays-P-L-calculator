import type { Metadata } from "next";
import Link from "next/link";
import { Eye, EyeOff, Link2, Mail, TriangleAlert } from "lucide-react";
import { LocalTime } from "@/components/ui/local-time";
import { requirePageUser } from "@/lib/app-user";
import { isUuid } from "@/lib/http";
import { LINKS_SHOWN, trackShares, type TrackedLink } from "@/lib/services/share-tracking";
import type { ShareNode } from "@/lib/share-tree";
import { createAdminClient } from "@/lib/supabase/admin";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Sharing · Techjays ValueSight" };

/** For staff: every prospect link, who passed the summary on to whom, and when each was opened. */
export default async function SharesPage({ searchParams }: { searchParams: Promise<{ session?: string }> }) {
  await requirePageUser();
  const { session } = await searchParams;
  const only = isUuid(session) ? session : null;
  const links = await trackShares(createAdminClient(), only);
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <p className="section-label">Sharing</p>
        <h1 className="mt-2 font-heading text-3xl font-bold text-ink">
          {only && links[0] ? `Who has seen ${links[0].company}'s case` : "Who has seen each business case"}
        </h1>
        <p className="mt-2 text-sm text-ink-muted">
          Names are as people typed them. Anyone who has a link can open it, so an open may not be the person named.
          {only && (
            <>
              {" "}
              <Link href="/shares" className="font-semibold text-accent-ink underline-offset-4 hover:underline">
                Show all companies
              </Link>
            </>
          )}
        </p>
      </div>
      {links.length === 0 && (
        <p className="rounded-card border border-line bg-card p-6 text-sm text-ink-muted">
          No prospect links yet. Open a company&apos;s calculator and click Share with prospect to make one.
        </p>
      )}
      {links.map((link) => (
        <LinkCard key={link.id} link={link} />
      ))}
      {links.length === LINKS_SHOWN && (
        <p className="text-sm text-ink-muted">Showing the newest {LINKS_SHOWN} links.</p>
      )}
    </div>
  );
}

function LinkCard({ link }: { link: TrackedLink }) {
  return (
    <section aria-label={link.company} className="rounded-card border border-line bg-card p-5 md:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className="font-heading text-lg font-bold text-ink">
          <Link href={`/sessions/${link.session_id}`} className="underline-offset-4 hover:underline">
            {link.company}
          </Link>
        </h2>
        <span className={cn("text-xs font-semibold", link.active ? "text-good" : "text-ink-muted")}>
          {link.active ? "Link on" : "Link switched off"}
        </span>
      </div>
      <div className="mt-3 text-sm">
        <p className="font-semibold text-ink">{link.recipient ?? "Prospect (no name entered)"}</p>
        <p className="text-ink-muted">
          Link made <LocalTime iso={link.created_at} />
          {link.created_by && ` by ${link.created_by}`}
        </p>
        <Opened first={link.opened_at} last={link.last_opened_at} />
        {link.edited_at && (
          <p className="text-accent-ink">
            Changed numbers, last on <LocalTime iso={link.edited_at} />
          </p>
        )}
      </div>
      {link.shares.length > 0 ? (
        <Shares shares={link.shares} />
      ) : (
        <p className="mt-3 text-sm text-ink-muted">Not shared with anyone else yet.</p>
      )}
    </section>
  );
}

function Shares({ shares }: { shares: ShareNode[] }) {
  return (
    <ul className="mt-3 space-y-3 border-l-2 border-line pl-4">
      {shares.map((s) => {
        const Icon = s.kind === "email" ? Mail : Link2;
        return (
          <li key={s.id} className="text-sm">
            <p className="flex items-start gap-2 text-ink">
              <Icon className="mt-0.5 h-4 w-4 shrink-0 text-ink-muted" aria-hidden />
              <span className="min-w-0 break-words">
                <strong className="font-semibold">{s.sender}</strong>
                {s.kind === "email" ? " emailed it to " : " made a link for "}
                <strong className="font-semibold">{s.recipient ?? "someone (no name entered)"}</strong>
              </span>
            </p>
            <div className="pl-6">
              <p className="text-ink-muted">
                <LocalTime iso={s.created_at} />
              </p>
              {s.status === "sent" ? (
                <Opened first={s.opened_at} last={s.last_opened_at} />
              ) : (
                <p className="flex items-center gap-1.5 text-bad">
                  <TriangleAlert className="h-3.5 w-3.5" aria-hidden />
                  {s.status === "failed" ? "The email couldn't be sent" : "The email may not have been sent"}
                </p>
              )}
              {s.passedOn.length > 0 && <Shares shares={s.passedOn} />}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

function Opened({ first, last }: { first: string | null; last: string | null }) {
  if (!first)
    return (
      <p className="flex items-center gap-1.5 text-ink-muted">
        <EyeOff className="h-3.5 w-3.5" aria-hidden /> Not opened yet
      </p>
    );
  return (
    <p className="flex items-center gap-1.5 text-good">
      <Eye className="h-3.5 w-3.5 shrink-0" aria-hidden />
      <span>
        Opened <LocalTime iso={first} />
        {last && last !== first && (
          <>
            , last <LocalTime iso={last} />
          </>
        )}
      </span>
    </p>
  );
}
