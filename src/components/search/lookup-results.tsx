"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, Building2, Globe, Link2, MapPin, User } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { FIELD_LABEL } from "@/lib/fields";
import { cn, fmt, timeAgo } from "@/lib/utils";
import type { LookupSummary } from "@/app/api/sessions/[id]/summary/route";

// Departments first in a fixed order, then everything else alphabetically.
const ORDER = ["total_employees", "locations", "growth_6m_pct", "growth_12m_pct", "growth_24m_pct"];
const sortFacts = (a: string, b: string) => {
  const ia = ORDER.indexOf(a),
    ib = ORDER.indexOf(b);
  if (ia !== -1 || ib !== -1) return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
  return (FIELD_LABEL[a] ?? a).localeCompare(FIELD_LABEL[b] ?? b);
};

function show(key: string, v: number | null) {
  if (v == null) return "–";
  return key.endsWith("_pct") ? `${v > 0 ? "+" : ""}${fmt.one(v)}%` : fmt.int(v);
}

/** Everything a finished lookup found, shown under the search form: key figures, the company and the prospect. */
export function LookupResults({ sessionId, pending: pendingList }: { sessionId: string; pending: string[] }) {
  const pendingKey = pendingList.join(",");
  const [data, setData] = useState<LookupSummary | null>(null);
  const [err, setErr] = useState("");
  const [waiting, setWaiting] = useState<string[]>(pendingList);
  const [opening, setOpening] = useState(false);

  useEffect(() => {
    let stop = false;
    let tries = 0;
    let retry: ReturnType<typeof setTimeout> | undefined;
    const pending = pendingKey ? pendingKey.split(",") : [];
    async function load() {
      let d: LookupSummary;
      try {
        const res = await fetch(`/api/sessions/${sessionId}/summary`, { cache: "no-store" });
        if (!res.ok) throw new Error(String(res.status));
        d = (await res.json()) as LookupSummary;
      } catch {
        if (!stop) setErr("Could not load the results.");
        return;
      }
      if (stop) return;
      setData(d);
      // Clay answers after the dashboard opens: poll for up to 45 seconds.
      const still = pending.filter((p) => d.sources.find((s) => s.source === p)?.state === "none");
      if (still.length && tries++ < 9) {
        setWaiting(still);
        retry = setTimeout(load, 5000);
      } else {
        // Gave up waiting: show the source's real state instead of "Arriving…".
        setWaiting([]);
      }
    }
    load();
    return () => {
      stop = true;
      clearTimeout(retry);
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
      <div className="animate-rise rounded-card border-2 border-accent bg-tj-navy p-5 text-white md:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex min-w-0 items-start gap-4">
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-card bg-accent font-heading text-2xl font-bold text-on-accent">
              {c.name.slice(0, 1).toUpperCase()}
            </span>
            <div className="min-w-0">
              <p className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-accent-ink">
                Company found
              </p>
              <h2 className="mt-1 truncate font-heading text-2xl font-bold md:text-3xl">{c.name}</h2>
              <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm text-white/75">
                {c.domain && (
                  <a
                    href={`https://${c.domain}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 hover:text-white"
                  >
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
                  <a
                    href={c.linkedin_url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 hover:text-white"
                  >
                    <Link2 className="h-4 w-4" /> LinkedIn
                  </a>
                )}
              </div>
            </div>
          </div>
          <Button
            asChild
            size="lg"
            className={cn("transition-transform active:scale-[0.98]", opening && "pointer-events-none opacity-90")}
          >
            <Link
              href={`/sessions/${data.session_id}${waiting.length ? `?pending=${waiting.join(",")}` : ""}`}
              onClick={() => setOpening(true)}
              aria-busy={opening}
            >
              {opening ? (
                <>
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-black/20 border-t-black" />{" "}
                  Opening…
                </>
              ) : (
                <>
                  Open calculator <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                </>
              )}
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
              <a
                href={data.person.linkedin_url}
                target="_blank"
                rel="noreferrer"
                className="text-white/75 hover:text-white"
              >
                LinkedIn profile
              </a>
            )}
          </div>
        )}
      </div>

      <div style={{ animationDelay: "120ms" }} className="animate-rise grid gap-4 lg:grid-cols-3">
        <InfoCard data={data} waiting={waiting} />
        <AboutCompany data={data} />
        <AboutProspect data={data} />
      </div>
    </section>
  );
}

function CardHead({ title, note }: { title: string; note?: string }) {
  return (
    <div>
      <p className="font-heading text-lg font-bold text-ink">{title}</p>
      {note && (
        <p suppressHydrationWarning className="mt-0.5 text-xs text-ink-muted">
          {note}
        </p>
      )}
    </div>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-3 py-2">
      <dt className="shrink-0 text-ink-muted">{label}</dt>
      <dd className="min-w-0 break-words text-right font-semibold text-ink">{children}</dd>
    </div>
  );
}

function Tags({ items }: { items: string[] }) {
  return (
    <div className="mt-1.5 flex flex-wrap gap-1.5">
      {items.map((t) => (
        <span key={t} className="rounded-full bg-tile px-2.5 py-1 text-xs font-medium text-ink">
          {t}
        </span>
      ))}
    </div>
  );
}

/** The key figures, merged across sources: one best value per field. */
function InfoCard({ data, waiting }: { data: LookupSummary; waiting: string[] }) {
  const facts = [...data.info].sort((a, b) => sortFacts(a.field_key, b.field_key));
  const fetched = data.sources
    .map((s) => s.fetched_at)
    .filter((t): t is string => !!t)
    .sort()
    .pop();
  return (
    <div className="card">
      <CardHead title="Info" note={fetched ? `Updated ${timeAgo(fetched)}` : undefined} />
      {facts.length ? (
        <dl className="mt-4 divide-y divide-line text-sm">
          {facts.map((f) => (
            <Row key={f.field_key} label={FIELD_LABEL[f.field_key] ?? f.field_key}>
              <span className="tnum">{show(f.field_key, f.value_num)}</span>
            </Row>
          ))}
        </dl>
      ) : (
        <p className="mt-4 text-sm text-ink-muted">No figures found for this company.</p>
      )}
      {waiting.length > 0 && (
        <p className="mt-3 flex items-center gap-2 text-xs text-ink-muted">
          <span className="h-2 w-2 animate-pulse rounded-full bg-accent" /> More figures arriving…
        </p>
      )}
    </div>
  );
}

function AboutCompany({ data }: { data: LookupSummary }) {
  const a = data.about;
  const c = data.company;
  const place = [c.hq_city, c.hq_country].filter(Boolean).join(", ");
  const site = a.website ?? (c.domain ? `https://${c.domain}` : null);
  return (
    <div className="card">
      <CardHead title="About the company" note={c.name} />
      {a.description ? (
        <p className="mt-4 text-sm leading-relaxed text-ink">{a.description}</p>
      ) : (
        <p className="mt-4 text-sm text-ink-muted">No description found for this company.</p>
      )}
      <dl className="mt-3 divide-y divide-line text-sm">
        {c.industry && <Row label="Industry">{c.industry}</Row>}
        {a.founded_year && <Row label="Founded">{a.founded_year}</Row>}
        {(a.address || place) && <Row label="Headquarters">{a.address || place}</Row>}
        {a.phone && <Row label="Phone">{a.phone}</Row>}
        {site && (
          <Row label="Website">
            <a href={site} target="_blank" rel="noreferrer" className="hover:text-accent-ink">
              {site.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "")}
            </a>
          </Row>
        )}
        {a.socials.length > 0 && (
          <Row label="Social">
            {a.socials.map((s, i) => (
              <span key={s.label}>
                {i > 0 && " · "}
                <a href={s.url} target="_blank" rel="noreferrer" className="hover:text-accent-ink">
                  {s.label}
                </a>
              </span>
            ))}
          </Row>
        )}
      </dl>
      {a.keywords.length > 0 && (
        <div className="mt-3">
          <p className="text-xs font-semibold text-ink-muted">What they do</p>
          <Tags items={a.keywords} />
        </div>
      )}
      {a.technologies.length > 0 && (
        <div className="mt-3">
          <p className="text-xs font-semibold text-ink-muted">Tools they use</p>
          <Tags items={a.technologies} />
        </div>
      )}
    </div>
  );
}

function AboutProspect({ data }: { data: LookupSummary }) {
  const p = data.person;
  return (
    <div className="card">
      <CardHead title="About the prospect" note={p?.full_name ?? undefined} />
      {!p ? (
        <p className="mt-4 text-sm text-ink-muted">
          No contact for this lookup. Search with a work email or LinkedIn link to get the person as well as the
          company.
        </p>
      ) : (
        <>
          {p.headline && <p className="mt-4 text-sm leading-relaxed text-ink">{p.headline}</p>}
          <dl className="mt-3 divide-y divide-line text-sm">
            {p.full_name && <Row label="Name">{p.full_name}</Row>}
            {p.title && <Row label="Title">{p.title}</Row>}
            {p.seniority && (
              <Row label="Seniority">{p.seniority.replace(/_/g, " ").replace(/^\w/, (m) => m.toUpperCase())}</Row>
            )}
            {p.departments.length > 0 && (
              <Row label="Department">
                {p.departments.map((d) => d.replace(/^master_/, "").replace(/_/g, " ")).join(", ")}
              </Row>
            )}
            {p.location && <Row label="Location">{p.location}</Row>}
            <Row label="Company">{data.company.name}</Row>
            {p.email && (
              <Row label="Email">
                <a href={`mailto:${p.email}`} className="hover:text-accent-ink">
                  {p.email}
                </a>
              </Row>
            )}
            {p.linkedin_url && (
              <Row label="LinkedIn">
                <a href={p.linkedin_url} target="_blank" rel="noreferrer" className="hover:text-accent-ink">
                  View profile
                </a>
              </Row>
            )}
          </dl>
        </>
      )}
    </div>
  );
}
