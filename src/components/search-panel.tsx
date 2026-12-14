"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, Building2, MapPin, Search, Users, AlertTriangle, Info } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { SourceBadge } from "@/components/source-badge";
import { cn, fmt, timeAgo } from "@/lib/utils";
import { detectInput, KIND_LABEL } from "@/lib/input-kind";

export interface Candidate {
  name: string;
  domain: string;
  city: string | null;
  country: string | null;
  employees: number | null;
  linkedin_url?: string | null;
}

export interface RecentLookup {
  id: string;
  raw_input: string;
  input_kind: string;
  status: string;
  candidates: Candidate[] | null;
  created_at: string;
  error_message: string | null;
  resolved_company_id: string | null;
  company: { name: string; domain: string | null } | null;
  user: { full_name: string | null; email: string } | null;
}

type LookupResponse =
  | { status: "done"; session_id: string; used_cache?: boolean; pending_sources?: string[] }
  | { status: "needs_choice"; lookup_id: string; candidates: Candidate[] }
  | { status: "not_found"; lookup_id?: string; free_email?: boolean; message: string }
  | { status: "error"; kind?: string; message: string; cached?: { session_id: string; company_name: string } | null };

const STATUS_STYLE: Record<string, string> = {
  done: "bg-accent text-black",
  partial: "bg-accent/20 text-accent-ink",
  needs_choice: "bg-tj-navy text-accent dark:bg-white dark:text-black",
  pending: "bg-line text-ink-muted",
  enriching: "bg-line text-ink-muted",
  not_found: "bg-line text-ink-muted",
  error: "bg-bad/10 text-bad",
};
const STATUS_LABEL: Record<string, string> = {
  done: "Ready",
  partial: "Partial",
  needs_choice: "Pick a company",
  pending: "Pending",
  enriching: "Enriching",
  not_found: "Not found",
  error: "Error",
};

const TABS = [
  { key: "all", label: "All", match: () => true },
  { key: "ready", label: "Ready", match: (r: RecentLookup) => r.status === "done" || r.status === "partial" },
  { key: "choice", label: "Pick a company", match: (r: RecentLookup) => r.status === "needs_choice" },
  { key: "not_found", label: "Not found", match: (r: RecentLookup) => r.status === "not_found" },
  { key: "error", label: "Failed", match: (r: RecentLookup) => r.status === "error" },
] as const;

export function SearchPanel({
  initialQuery,
  recent,
  tiles,
  overview,
}: {
  initialQuery: string;
  recent: RecentLookup[];
  tiles?: React.ReactNode;
  overview?: React.ReactNode;
}) {
  const router = useRouter();
  const [input, setInput] = useState(initialQuery);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<LookupResponse | null>(null);
  const [lastInput, setLastInput] = useState("");
  const [tab, setTab] = useState<(typeof TABS)[number]["key"]>("all");
  const [filter, setFilter] = useState("");
  const ran = useRef(false);

  async function lookup(raw: string, chooseDomain?: string) {
    setBusy(true);
    setResult(null);
    setLastInput(raw);
    try {
      const res = await fetch("/api/lookup", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ input: raw, choose_domain: chooseDomain }),
      });
      const data = (await res.json()) as LookupResponse;
      if (data.status === "done") {
        const pending = data.pending_sources?.length ? `?pending=${data.pending_sources.join(",")}` : "";
        router.push(`/sessions/${data.session_id}${pending}`);
        return; // keep the loading state until the dashboard opens
      }
      setResult(data);
    } catch {
      setResult({ status: "error", message: "Could not reach the app server. Check your connection." });
    }
    setBusy(false);
  }

  useEffect(() => {
    if (initialQuery && !ran.current) {
      ran.current = true;
      lookup(initialQuery);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialQuery]);

  const detected = input.trim() ? detectInput(input) : null;
  const f = filter.trim().toLowerCase();
  const active = TABS.find((t) => t.key === tab)!;
  const shown = recent.filter(
    (r) => active.match(r) && (!f || [r.raw_input, r.company?.name, r.company?.domain].some((v) => v?.toLowerCase().includes(f))),
  );

  return (
    <div className="space-y-6">
      <section className="card">
        <p className="section-label">Prospect lookup</p>
        <h1 className="mt-2 font-heading text-3xl font-extrabold tracking-tight text-ink md:text-4xl">Who are you talking to?</h1>
        <form
          className="mt-5"
          onSubmit={(e) => {
            e.preventDefault();
            if (input.trim() && !busy) lookup(input.trim());
          }}
        >
          <div className="flex flex-col gap-3 sm:flex-row">
            <label className="relative flex-1">
              <span className="sr-only">Email, LinkedIn URL, website or company name</span>
              <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-ink-muted" />
              <input
                autoFocus
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Email, LinkedIn URL, website or company name"
                className="h-14 w-full rounded-card border border-line bg-bg pl-12 pr-4 text-base text-ink outline-none focus:border-ink focus:bg-card focus:ring-2 focus:ring-accent/40"
              />
            </label>
            <Button type="submit" size="lg" className="h-14 px-8" disabled={busy || !input.trim()}>
              {busy ? "Looking up…" : "Look up"}
            </Button>
          </div>
          <p className="mt-3 text-sm text-ink-muted">
            Accepts a work email, a LinkedIn person or company URL, a website or domain, or a company name.
            {detected && detected.kind !== "unknown" && (
              <span className="ml-2 inline-flex items-center rounded-full bg-accent/15 px-2.5 py-0.5 text-xs font-semibold text-accent-ink">
                Detected: {KIND_LABEL[detected.kind]}
                {detected.freeEmail && " (personal email)"}
              </span>
            )}
          </p>
        </form>
      </section>

      {busy && <LookupProgress />}
      {!busy && result && <ResultView result={result} lastInput={lastInput} onChoose={(d) => lookup(lastInput, d)} />}

      {tiles}
      {overview}

      <section className="card p-0 md:p-0">
        <div className="space-y-4 p-5 md:p-6">
          <p className="section-label">Recent lookups</p>
          <div className="flex flex-wrap gap-2">
            {TABS.map((t) => (
              <button key={t.key} onClick={() => setTab(t.key)} className={cn("pill", tab === t.key && "pill-active")} aria-pressed={tab === t.key}>
                {t.label} <span className="tnum opacity-70">{recent.filter(t.match).length}</span>
              </button>
            ))}
          </div>
          <input
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder="Search company, domain or what was typed"
            className="h-10 w-full max-w-md rounded-btn border border-line bg-card px-3 text-sm text-ink outline-none focus:border-ink"
          />
        </div>
        {shown.length === 0 ? (
          <p className="border-t border-line p-6 text-sm text-ink-muted">
            {recent.length === 0 ? "No lookups yet. Search for a prospect to get started." : "Nothing matches this view."}
          </p>
        ) : (
          <ul className="divide-y divide-line border-t border-line">
            {shown.map((r) => (
              <RecentRow key={r.id} r={r} onPick={(c) => lookup(r.raw_input, c.domain)} />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

/** One skeleton row per source while n8n works: never one big spinner. */
function LookupProgress() {
  const rows = [
    { k: "apollo" as const, text: "Company enrichment" },
    { k: "clay" as const, text: "Locations and growth (arrives after the dashboard opens)" },
    { k: "moldsets" as const, text: "Company search by domain" },
  ];
  return (
    <div className="card" aria-live="polite">
      <p className="section-label">Enriching</p>
      <ul className="mt-4 space-y-4">
        {rows.map((r) => (
          <li key={r.k} className="flex items-center gap-4">
            <SourceBadge kind={r.k} className="w-20 justify-center" />
            <div className="flex-1">
              <Skeleton className="h-3 w-2/3" />
              <p className="mt-1.5 text-xs text-ink-muted">{r.text}</p>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

function ResultView({ result, lastInput, onChoose }: { result: LookupResponse; lastInput: string; onChoose: (domain: string) => void }) {
  if (result.status === "needs_choice") {
    return (
      <section>
        <p className="section-label mb-3">Several companies match “{lastInput}”: pick one</p>
        <CandidateGrid candidates={result.candidates} onChoose={onChoose} />
      </section>
    );
  }
  if (result.status === "not_found") {
    return (
      <div className="card">
        <div className="flex gap-3">
          <Info className="mt-0.5 h-5 w-5 shrink-0 text-accent-ink" />
          <div className="flex-1">
            <p className="font-medium text-ink">{result.free_email ? "That's a personal email address." : "No company found."}</p>
            <p className="mt-1 text-sm text-ink-muted">
              {result.free_email
                ? "Gmail, Outlook and similar addresses don't tell us the employer. Enter the company's website instead."
                : "None of the sources know this company. You can still build the business case by entering the numbers by hand."}
            </p>
            {!result.free_email && <ManualEntry defaultName={lastInput} lookupId={result.lookup_id} />}
          </div>
        </div>
      </div>
    );
  }
  if (result.status === "error") {
    const limited = result.kind === "rate_limited";
    return (
      <div className={cn("card border-l-4", limited ? "border-l-assumption" : "border-l-bad")}>
        <div className="flex gap-3">
          <AlertTriangle className={cn("mt-0.5 h-5 w-5 shrink-0", limited ? "text-assumption" : "text-bad")} />
          <div>
            <p className="font-medium text-ink">{limited ? "Data provider limit reached" : "Lookup failed"}</p>
            <p className="mt-1 text-sm text-ink-muted">{result.message}</p>
            {result.cached && (
              <Link href={`/sessions/${result.cached.session_id}`} className="link-arrow mt-3">
                Open cached data for {result.cached.company_name} <ArrowRight className="h-4 w-4" />
              </Link>
            )}
          </div>
        </div>
      </div>
    );
  }
  return null;
}

function CandidateGrid({ candidates, onChoose }: { candidates: Candidate[]; onChoose: (domain: string) => void }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {candidates.map((c) => (
        <button
          key={c.domain}
          onClick={() => onChoose(c.domain)}
          className="card group text-left transition-colors hover:border-accent focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-btn bg-tj-navy font-heading text-sm font-bold text-white">
              {c.name.slice(0, 1).toUpperCase()}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate font-heading font-bold text-ink">{c.name}</p>
              <p className="truncate text-sm text-accent-ink">{c.domain}</p>
              <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-muted">
                {(c.city || c.country) && (
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5" /> {[c.city, c.country].filter(Boolean).join(", ")}
                  </span>
                )}
                {c.employees != null && (
                  <span className="inline-flex items-center gap-1 tnum">
                    <Users className="h-3.5 w-3.5" /> {fmt.int(c.employees)} employees
                  </span>
                )}
              </div>
            </div>
            <ArrowRight className="h-4 w-4 text-ink-muted group-hover:text-accent-ink" />
          </div>
        </button>
      ))}
    </div>
  );
}

function ManualEntry({ defaultName, lookupId }: { defaultName: string; lookupId?: string }) {
  const router = useRouter();
  const [name, setName] = useState(detectInput(defaultName).kind === "company_name" ? defaultName : "");
  const [domain, setDomain] = useState(detectInput(defaultName).domain ?? "");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="mt-4 grid gap-3 sm:grid-cols-[1fr_1fr_auto]"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setErr("");
        const res = await fetch("/api/sessions", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ name, domain, lookup_id: lookupId }),
        });
        const data = await res.json();
        if (res.ok) router.push(`/sessions/${data.session_id}`);
        else {
          setErr(data.error ?? "Could not start the calculator.");
          setBusy(false);
        }
      }}
    >
      <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Company name" className="h-10 rounded-btn border border-line bg-card px-3 text-sm outline-none focus:border-accent" />
      <input value={domain} onChange={(e) => setDomain(e.target.value)} placeholder="Website (optional)" className="h-10 rounded-btn border border-line bg-card px-3 text-sm outline-none focus:border-accent" />
      <Button type="submit" disabled={busy}>
        Enter numbers by hand
      </Button>
      {err && <p className="text-sm text-bad sm:col-span-3">{err}</p>}
    </form>
  );
}

function RecentRow({ r, onPick }: { r: RecentLookup; onPick: (c: Candidate) => void }) {
  const [open, setOpen] = useState(false);
  const who = r.user?.full_name || r.user?.email || "Unknown";
  const title = r.company?.name || r.raw_input;
  const content = (
    <div className="flex items-center gap-4 px-5 py-3.5">
      <Building2 className="h-4 w-4 shrink-0 text-ink-muted" />
      <div className="min-w-0 flex-1">
        <p className="truncate font-medium text-ink">{title}</p>
        <p className="truncate text-xs text-ink-muted">
          {r.company?.domain ? `${r.company.domain} · ` : ""}
          {who} · {timeAgo(r.created_at)}
        </p>
      </div>
      <span className={cn("rounded-full px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide", STATUS_STYLE[r.status] ?? STATUS_STYLE.pending)}>
        {STATUS_LABEL[r.status] ?? r.status}
      </span>
    </div>
  );

  if ((r.status === "done" || r.status === "partial") && r.resolved_company_id) {
    return (
      <li>
        <Link href={`/companies/${r.resolved_company_id}`} className="block hover:bg-bg">
          {content}
        </Link>
      </li>
    );
  }
  if (r.status === "needs_choice" && r.candidates?.length) {
    return (
      <li>
        <button className="block w-full text-left hover:bg-bg" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
          {content}
        </button>
        {open && (
          <div className="border-t border-line bg-bg p-4">
            <CandidateGrid candidates={r.candidates} onChoose={(d) => onPick(r.candidates!.find((c) => c.domain === d)!)} />
          </div>
        )}
      </li>
    );
  }
  return <li title={r.error_message ?? undefined}>{content}</li>;
}
