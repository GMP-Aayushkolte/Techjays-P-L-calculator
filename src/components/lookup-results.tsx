"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, Building2, Globe, Link2, MapPin, User } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { FIELD_LABEL, SOURCE_LABEL } from "@/lib/fields";
import { cn, fmt, timeAgo } from "@/lib/utils";
import type { LookupSummary } from "@/app/api/sessions/[id]/summary/route";

const STATE: Record<string, { text: string; cls: string }> = {
  ok: { text: "Found", cls: "bg-accent text-black" },
  not_found: { text: "Nothing found", cls: "bg-line text-ink-muted" },
  error: { text: "Error", cls: "bg-bad/10 text-bad" },
  rate_limited: { text: "Limit reached", cls: "bg-assumption/15 text-assumption" },
  none: { text: "Not connected", cls: "bg-line text-ink-muted" },
  pending: { text: "Arriving…", cls: "bg-tj-navy text-accent dark:bg-white dark:text-black" },
};

// Departments first in a fixed order, then everything else alphabetically.
const ORDER = ["total_employees", "locations", "growth_6m_pct", "growth_12m_pct", "growth_24m_pct"];
const sortFacts = (a: string, b: string) => {
  const ia = ORDER.indexOf(a), ib = ORDER.indexOf(b);
  if (ia !== -1 || ib !== -1) return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
  return (FIELD_LABEL[a] ?? a).localeCompare(FIELD_LABEL[b] ?? b);
};

function show(key: string, v: number | null) {
  if (v == null) return "–";
  return key.endsWith("_pct") ? `${v > 0 ? "+" : ""}${fmt.one(v)}%` : fmt.int(v);
}

/** Everything a finished lookup found, grouped by source, shown under the search form. */
export function LookupResults({ sessionId, pending: pendingList }: { sessionId: string; pending: string[] }) {
  const pendingKey = pendingList.join(",");
  const [data, setData] = useState<LookupSummary | null>(null);
  const [err, setErr] = useState("");
  const [waiting, setWaiting] = useState<string[]>(pendingList);

  useEffect(() => {
    let stop = false;
    let tries = 0;
    const pending = pendingKey ? pendingKey.split(",") : [];
    async function load() {
      const res = await fetch(`/api/sessions/${sessionId}/summary`, { cache: "no-store" });
      if (stop) return;
      if (!res.ok) {
        setErr("Could not load the results.");
        return;
      }
      const d = (await res.json()) as LookupSummary;
      setData(d);
      // Clay answers after the dashboard opens: poll for up to 45 seconds.
      const still = pending.filter((p) => d.sources.find((s) => s.source === p)?.state === "none");
      if (still.length && tries++ < 9) {
        setWaiting(still);
        setTimeout(load, 5000);
      } else {
        // Gave up waiting: show the source's real state instead of "Arriving…".
        setWaiting([]);
      }
    }
    load();
    return () => {
      stop = true;
    };
  }, [sessionId, pendingKey]);

  if (err) return <p className="card text-sm text-bad">{err}</p>;
  if (!data) {
    return (
      <div className="card space-y-3" aria-live="polite">
        <Skeleton className="h-6 w-1/3" />
        <Skeleton className="h-4 w-1/2" />
      </div>
    );
  }

  const c = data.company;
  const place = [c.hq_city, c.hq_country].filter(Boolean).join(", ");
  return (
    <section className="space-y-4" aria-live="polite">
      <div className="rounded-card border-2 border-accent bg-tj-navy p-5 text-white md:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex min-w-0 items-start gap-4">
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-card bg-accent font-heading text-2xl font-extrabold text-black">
              {c.name.slice(0, 1).toUpperCase()}
            </span>
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-accent">Company found</p>
              <h2 className="mt-1 truncate font-heading text-2xl font-extrabold md:text-3xl">{c.name}</h2>
              <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm text-white/75">
                {c.domain && (
                  <a href={`https://${c.domain}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 hover:text-white">
                    <Globe className="h-4 w-4" /> {c.domain}
                  </a>
                )}
                {c.industry && (
                  <span className="inline-flex items-center gap-1.5">
                    <Building2 className="h-4 w-4" /> {c.industry}
                  </span>
                )}
                {place && (
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="h-4 w-4" /> {place}
                  </span>
                )}
                {c.linkedin_url && (
                  <a href={c.linkedin_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 hover:text-white">
                    <Link2 className="h-4 w-4" /> LinkedIn
                  </a>
                )}
              </div>
            </div>
          </div>
          <Button asChild size="lg">
            <Link href={`/sessions/${data.session_id}${waiting.length ? `?pending=${waiting.join(",")}` : ""}`}>
              Open calculator <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
        </div>

        {data.person && (
          <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-1 border-t border-white/15 pt-4 text-sm">
            <span className="inline-flex items-center gap-1.5 font-semibold">
              <User className="h-4 w-4 text-accent" /> {data.person.full_name ?? "Contact"}
            </span>
            {data.person.title && <span className="text-white/75">{data.person.title}</span>}
            {data.person.email && <span className="text-white/75">{data.person.email}</span>}
            {data.person.linkedin_url && (
              <a href={data.person.linkedin_url} target="_blank" rel="noreferrer" className="text-white/75 hover:text-white">
                LinkedIn profile
              </a>
            )}
          </div>
        )}
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        {data.sources.map((s) => {
          const isWaiting = waiting.includes(s.source);
          const st = STATE[isWaiting ? "pending" : s.state] ?? STATE.none;
          const facts = [...s.facts].sort((a, b) => sortFacts(a.field_key, b.field_key));
          return (
            <div key={s.source} className="card">
              <div className="flex items-center justify-between gap-3">
                <p className="font-heading text-lg font-extrabold text-ink">{SOURCE_LABEL[s.source]}</p>
                <span className={cn("rounded-full px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide", st.cls)}>{st.text}</span>
              </div>
              {s.fetched_at && <p className="mt-0.5 text-xs text-ink-muted">Fetched {timeAgo(s.fetched_at)}</p>}
              {isWaiting ? (
                <div className="mt-4 space-y-2.5">
                  <Skeleton className="h-3.5 w-3/4" />
                  <Skeleton className="h-3.5 w-2/3" />
                  <Skeleton className="h-3.5 w-1/2" />
                </div>
              ) : facts.length ? (
                <dl className="mt-4 divide-y divide-line text-sm">
                  {facts.map((f) => (
                    <div key={f.field_key} className="flex justify-between gap-3 py-2">
                      <dt className="text-ink-muted">{FIELD_LABEL[f.field_key] ?? f.field_key}</dt>
                      <dd className="font-semibold text-ink tnum">{show(f.field_key, f.value_num)}</dd>
                    </div>
                  ))}
                </dl>
              ) : (
                <p className="mt-4 text-sm text-ink-muted">
                  {s.state === "none"
                    ? "No answer from this source yet. It isn't connected in the n8n workflow, or it hasn't run for this company."
                    : "No figures from this source."}
                </p>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
