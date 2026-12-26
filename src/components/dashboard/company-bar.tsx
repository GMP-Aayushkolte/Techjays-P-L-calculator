"use client";
import { ArrowRight, History, Link2, Loader2, PencilLine, Save } from "lucide-react";
import { CompanyLogo } from "@/components/brand/company-logo";
import { Button } from "@/components/ui/button";
import { timeAgo } from "@/lib/utils";
import { startTour } from "./guided-tour";
import type { SessionApi } from "./use-session";

/** One slim line: company, source status and the page's actions. */
export function CompanyBar({
  api,
  onRefresh,
  refreshing,
  onCall,
  onHistory,
  onSave,
  onProspect,
  onShare,
}: {
  api: SessionApi;
  onRefresh: () => void;
  refreshing: boolean;
  onCall: () => void;
  onHistory: () => void;
  onSave: () => void;
  onProspect: () => void;
  onShare: () => void;
}) {
  const { company } = api.data;
  const hq = [company.hq_city, company.hq_country].filter(Boolean).join(", ");
  return (
    <section
      data-tour="company"
      className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-card border border-line bg-card px-4 py-2.5"
    >
      <CompanyLogo name={company.name} domain={company.domain} logoUrl={company.logo_url} />
      <div className="min-w-0">
        <p className="truncate text-sm font-bold text-ink">
          {company.name}
          {company.domain && (
            <a
              href={`https://${company.domain}`}
              target="_blank"
              rel="noreferrer"
              className="ml-2 font-normal text-accent-ink hover:underline"
            >
              {company.domain}
            </a>
          )}
        </p>
        <p className="truncate text-xs text-ink-muted">
          {/* "updated 3 min ago" can read differently on the server and in the browser. */}
          <span suppressHydrationWarning>
            {[company.industry, hq && `HQ ${hq}`, `updated ${timeAgo(api.data.session.updated_at)}`]
              .filter(Boolean)
              .join(" · ")}
          </span>
          {api.saving && " · saving…"}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        {api.clayPending && (
          <span className="inline-flex h-6 items-center gap-1 rounded-full border border-line px-2.5 text-[11px] font-medium text-ink-muted">
            <Loader2 className="h-3.5 w-3.5 animate-spin" /> Loading more data
          </span>
        )}
        {company.domain && (
          <button
            onClick={onRefresh}
            disabled={refreshing}
            className="ml-1 text-xs font-semibold text-accent-ink hover:underline disabled:opacity-50"
          >
            {refreshing ? "Refreshing…" : "Refresh"}
          </button>
        )}
        <button
          type="button"
          onClick={startTour}
          className="ml-1 text-xs font-semibold text-accent-ink hover:underline"
        >
          Tour
        </button>
      </div>
      <div className="ml-auto flex flex-wrap items-center gap-2">
        <Button variant="outline" size="sm" onClick={onCall}>
          <PencilLine className="h-4 w-4" /> Call inputs
        </Button>
        <Button variant="ghost" size="sm" onClick={onHistory} aria-label="Edit history">
          <History className="h-4 w-4" /> {api.data.edits.length}
        </Button>
        <Button variant="outline" size="sm" onClick={onSave} disabled={api.saving}>
          <Save className="h-4 w-4" /> Save
        </Button>
        <Button variant="outline" size="sm" onClick={onProspect}>
          <Link2 className="h-4 w-4" /> Share with prospect
        </Button>
        <Button data-tour="cxo" variant="cta" size="md" onClick={onShare} disabled={api.saving} className="text-[15px]">
          Open CXO summary <ArrowRight className="h-4 w-4" />
        </Button>
      </div>
    </section>
  );
}
