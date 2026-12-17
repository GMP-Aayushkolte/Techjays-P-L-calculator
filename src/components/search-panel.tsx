"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ViewSwap } from "@/components/motion/reveal";
import { ArrowRight, Building2, Globe, Link2, Mail, MapPin, Search, Users, AlertTriangle, Info } from "lucide-react";
import { LookupResults } from "@/components/lookup-results";
import { Button } from "@/components/ui/button";
import { cn, fmt, timeAgo } from "@/lib/utils";
import { detectInput } from "@/lib/input-kind";
import { StepProgress, WorkingBar } from "@/components/motion/motion";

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
  done: "bg-accent text-on-accent",
  partial: "bg-accent/20 text-accent-ink",
  needs_choice: "bg-lilac text-tj-navy dark:text-white",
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

interface Fields {
  email: string;
  linkedin: string;
  website: string;
  name: string;
}
const EMPTY: Fields = { email: "", linkedin: "", website: "", name: "" };

// Order is also the search priority: the most precise identifier wins.
const FIELD_DEFS = [
  {
    key: "email",
    label: "Work email",
    icon: Mail,
    placeholder: "name@company.com",
    hint: "Enter a full email address.",
    valid: (v: string) => detectInput(v).kind === "email",
  },
  {
    key: "linkedin",
    label: "LinkedIn URL",
    icon: Link2,
    placeholder: "linkedin.com/in/… or linkedin.com/company/…",
    hint: "Paste a LinkedIn profile or company page link.",
    valid: (v: string) => /linkedin\.com\/(in|company)\//i.test(v),
  },
  {
    key: "website",
    label: "Company website",
    icon: Globe,
    placeholder: "company.com",
    hint: "Enter a website such as company.com.",
    valid: (v: string) => detectInput(v).kind === "domain",
  },
  {
    key: "name",
    label: "Company name",
    icon: Building2,
    placeholder: "Company name",
    hint: "",
    valid: (v: string) => v.length > 1,
  },
] as const;

function pickPrimary(f: Fields): { key: keyof Fields; value: string } | null {
  for (const d of FIELD_DEFS) {
    const v = f[d.key].trim();
    if (v && d.valid(v)) return { key: d.key, value: v };
  }
  return null;
}

/** A ?q= link from the header or a recent lookup fills the matching field. */
function fieldsFromQuery(q: string): Fields {
  if (!q) return EMPTY;
  const k = detectInput(q).kind;
  if (k === "email") return { ...EMPTY, email: q };
  if (k === "linkedin_person" || k === "linkedin_company") return { ...EMPTY, linkedin: q };
  if (k === "domain") return { ...EMPTY, website: q };
  return { ...EMPTY, name: q };
}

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
}: {
  initialQuery: string;
  recent: RecentLookup[];
  tiles?: React.ReactNode;
}) {
  const [fields, setFields] = useState<Fields>(() => fieldsFromQuery(initialQuery));
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<LookupResponse | null>(null);
  const [lastInput, setLastInput] = useState("");
  const [tab, setTab] = useState<(typeof TABS)[number]["key"]>("all");
  const [filter, setFilter] = useState("");
  const [page, setPage] = useState(0);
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
      setResult((await res.json()) as LookupResponse);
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
  }, [initialQuery]);

  const primary = pickPrimary(fields);
  const f = filter.trim().toLowerCase();
  const active = TABS.find((t) => t.key === tab)!;
  const shown = group(
    recent.filter(
      (r) =>
        active.match(r) &&
        (!f || [r.raw_input, r.company?.name, r.company?.domain].some((v) => v?.toLowerCase().includes(f))),
    ),
  );
  // 30 a page: a fixed-length list with page buttons instead of one long scroll.
  const pages = Math.max(1, Math.ceil(shown.length / PER_PAGE));
  const at = Math.min(page, pages - 1);
  const pageRows = shown.slice(at * PER_PAGE, at * PER_PAGE + PER_PAGE);
  const set = (k: keyof Fields) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setFields((x) => ({ ...x, [k]: e.target.value }));

  return (
    <div className="space-y-6">
      <section className="card animate-rise">
        <p className="section-label">Prospect lookup</p>
        <h1
          style={{ animationDelay: "80ms" }}
          className="animate-rise mt-2 font-heading text-3xl font-bold tracking-tight text-ink md:text-4xl"
        >
          Who are you talking to?
        </h1>
        <p style={{ animationDelay: "140ms" }} className="animate-rise mt-2 text-sm text-ink-muted">
          Fill in any one field. We find the rest, and the results appear below.
        </p>
        <form
          style={{ animationDelay: "200ms" }}
          className="animate-rise mt-5"
          onSubmit={(e) => {
            e.preventDefault();
            if (primary && !busy) lookup(primary.value);
          }}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            {FIELD_DEFS.map((d) => {
              const v = fields[d.key].trim();
              const bad = v && !d.valid(v);
              return (
                <label key={d.key} className="block">
                  <span className="flex items-center gap-2 text-sm font-semibold text-ink">
                    <d.icon className="h-4 w-4 text-ink-muted" /> {d.label}
                    {primary?.key === d.key && (
                      <span className="rounded-full bg-accent/20 px-2 py-0.5 font-mono text-[10px] font-medium uppercase tracking-[0.1em] text-accent-ink">
                        Used for search
                      </span>
                    )}
                  </span>
                  <input
                    value={fields[d.key]}
                    onChange={set(d.key)}
                    placeholder={d.placeholder}
                    inputMode={d.key === "email" ? "email" : "url"}
                    autoComplete="off"
                    className={cn(
                      "mt-1.5 h-12 w-full rounded-btn border bg-bg px-3.5 text-base text-ink outline-none focus:bg-card focus:ring-2 focus:ring-accent/40",
                      bad ? "border-bad focus:border-bad" : "border-line focus:border-ink",
                    )}
                  />
                  {bad && <span className="mt-1 block text-xs text-bad">{d.hint}</span>}
                </label>
              );
            })}
          </div>
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <Button type="submit" size="lg" className="h-12 px-8" disabled={busy || !primary}>
              <Search className="h-4 w-4" /> {busy ? "Searching…" : "Search"}
            </Button>
            {Object.values(fields).some((v) => v.trim()) && (
              <Button
                type="button"
                variant="ghost"
                onClick={() => {
                  setFields(EMPTY);
                  setResult(null);
                }}
                disabled={busy}
              >
                Clear
              </Button>
            )}
            <p className="text-xs text-ink-muted">
              Several fields filled? The most precise one is used: work email, then LinkedIn, then website, then company
              name.
            </p>
          </div>
        </form>
      </section>

      {/* Working → results → next step hand over with a short cross-fade and slide. */}
      <ViewSwap
        id={busy ? "busy" : result ? `${result.status}-${"session_id" in result ? result.session_id : ""}` : "idle"}
      >
        {busy && <LookupProgress />}
        {!busy && result?.status === "done" && (
          <LookupResults sessionId={result.session_id} pending={result.pending_sources ?? []} />
        )}
        {!busy && result && result.status !== "done" && (
          <ResultView result={result} lastInput={lastInput} onChoose={(d) => lookup(lastInput, d)} />
        )}
      </ViewSwap>

      {tiles}

      <section
        id="recent-lookups"
        style={{ animationDelay: "650ms" }}
        className="card animate-rise scroll-mt-24 p-0 md:p-0"
      >
        <div className="space-y-4 p-5 md:p-6">
          <p className="section-label">Recent lookups</p>
          <div className="flex flex-wrap gap-2">
            {TABS.map((t) => (
              <button
                key={t.key}
                onClick={() => {
                  setTab(t.key);
                  setPage(0);
                }}
                className={cn("pill", tab === t.key && "pill-active")}
                aria-pressed={tab === t.key}
              >
                {t.label} <span className="tnum opacity-70">{group(recent.filter(t.match)).length}</span>
              </button>
            ))}
          </div>
          <input
            value={filter}
            onChange={(e) => {
              setFilter(e.target.value);
              setPage(0);
            }}
            placeholder="Search company, domain or what was typed"
            className="h-10 w-full max-w-md rounded-btn border border-line bg-card px-3 text-sm text-ink outline-none focus:border-ink"
          />
        </div>
        {shown.length === 0 ? (
          <p className="border-t border-line p-6 text-sm text-ink-muted">
            {recent.length === 0
              ? "No lookups yet. Search for a prospect to get started."
              : "Nothing matches this view."}
          </p>
        ) : (
          <>
            <ul className="divide-y divide-line border-t border-line">
              {pageRows.map(({ r, count }) => (
                <RecentRow key={r.id} r={r} count={count} onPick={(c) => lookup(r.raw_input, c.domain)} />
              ))}
            </ul>
            <Pager
              page={at}
              pages={pages}
              total={shown.length}
              onPage={(n) => {
                setPage(n);
                document.getElementById("recent-lookups")?.scrollIntoView({ behavior: "smooth", block: "start" });
              }}
            />
          </>
        )}
      </section>
    </div>
  );
}

const PER_PAGE = 30;

/**
 * One row per company: every lookup that found the same company is grouped under its latest one.
 * Lookups without a company (not found, pick a company, failed) group by what was typed and their status.
 * The list comes newest first, so the first lookup of each group is the latest.
 */
/** What was typed, reduced to the thing looked up: a LinkedIn profile, an email, a domain, else the words. */
function inputKey(raw: string) {
  const t = raw.toLowerCase();
  const m =
    t.match(/linkedin\.com\/(?:in|company|pub)\/[^/?#\s]+/) ??
    t.match(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/) ??
    t.match(/(?:[a-z0-9-]+\.)+[a-z]{2,}/);
  return m ? m[0] : t.replace(/\s+/g, " ").trim();
}

function group(list: RecentLookup[]): { r: RecentLookup; count: number }[] {
  const out = new Map<string, { r: RecentLookup; count: number }>();
  for (const r of list) {
    const key =
      r.resolved_company_id && (r.status === "done" || r.status === "partial")
        ? `c:${r.resolved_company_id}`
        : `i:${r.status}:${inputKey(r.raw_input)}`;
    const g = out.get(key);
    if (g) g.count++;
    else out.set(key, { r, count: 1 });
  }
  return [...out.values()];
}

/** "1–30 of 84" with Previous / page numbers / Next; page numbers collapse around the current page. */
function Pager({
  page,
  pages,
  total,
  onPage,
}: {
  page: number;
  pages: number;
  total: number;
  onPage: (n: number) => void;
}) {
  if (total <= PER_PAGE) return null;
  const from = page * PER_PAGE + 1;
  const to = Math.min(total, from + PER_PAGE - 1);
  const nums = Array.from({ length: pages }, (_, i) => i).filter(
    (i) => i === 0 || i === pages - 1 || Math.abs(i - page) <= 1,
  );
  const btn =
    "inline-flex h-8 min-w-8 items-center justify-center rounded-btn border px-2.5 text-xs font-semibold transition disabled:pointer-events-none disabled:opacity-40";
  return (
    <nav
      aria-label="Recent lookups pages"
      className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-5 py-3 md:px-6"
    >
      <p className="text-xs text-ink-muted tnum">
        {from}–{to} of {total}
      </p>
      <div className="flex items-center gap-1">
        <button
          type="button"
          className={cn(btn, "border-line bg-card text-ink hover:border-accent/50")}
          disabled={page === 0}
          onClick={() => onPage(page - 1)}
        >
          Previous
        </button>
        {nums.map((n, i) => (
          <span key={n} className="flex items-center gap-1">
            {i > 0 && n - nums[i - 1] > 1 && <span className="px-1 text-xs text-ink-muted">…</span>}
            <button
              type="button"
              aria-current={n === page ? "page" : undefined}
              className={cn(
                btn,
                n === page
                  ? "border-accent bg-accent text-on-accent"
                  : "border-line bg-card text-ink hover:border-accent/50",
              )}
              onClick={() => onPage(n)}
            >
              {n + 1}
            </button>
          </span>
        ))}
        <button
          type="button"
          className={cn(btn, "border-line bg-card text-ink hover:border-accent/50")}
          disabled={page >= pages - 1}
          onClick={() => onPage(page + 1)}
        >
          Next
        </button>
      </div>
    </nav>
  );
}

/** Shown while n8n looks the prospect up. */
function LookupProgress() {
  return (
    <div className="card animate-rise space-y-4" role="status" aria-live="polite">
      <div>
        <p className="font-heading text-lg font-bold text-ink">Looking up the company…</p>
        <p className="mt-0.5 text-sm text-ink-muted">This usually takes 10 to 30 seconds.</p>
      </div>
      <WorkingBar />
      <StepProgress
        every={2500}
        steps={[
          "Finding the company",
          "Pulling headcount and departments",
          "Checking growth and locations",
          "Preparing the calculator",
        ]}
      />
    </div>
  );
}

function ResultView({
  result,
  lastInput,
  onChoose,
}: {
  result: LookupResponse;
  lastInput: string;
  onChoose: (domain: string) => void;
}) {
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
            <p className="font-medium text-ink">
              {result.free_email ? "That's a personal email address." : "No company found."}
            </p>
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
      <input
        required
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="Company name"
        className="h-10 rounded-btn border border-line bg-card px-3 text-sm outline-none focus:border-accent"
      />
      <input
        value={domain}
        onChange={(e) => setDomain(e.target.value)}
        placeholder="Website (optional)"
        className="h-10 rounded-btn border border-line bg-card px-3 text-sm outline-none focus:border-accent"
      />
      <Button type="submit" disabled={busy}>
        Enter numbers by hand
      </Button>
      {err && <p className="text-sm text-bad sm:col-span-3">{err}</p>}
    </form>
  );
}

function RecentRow({ r, count = 1, onPick }: { r: RecentLookup; count?: number; onPick: (c: Candidate) => void }) {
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
          {who} · {count > 1 ? "latest " : ""}
          {/* Server and browser clocks can differ by a minute: the time is allowed to differ. */}
          <span suppressHydrationWarning>{timeAgo(r.created_at)}</span>
        </p>
      </div>
      {count > 1 && (
        <span
          className="shrink-0 rounded-full bg-tile px-2.5 py-1 text-[11px] font-semibold tnum text-ink-muted"
          title={`Looked up ${count} times; the row opens the latest`}
        >
          {count} lookups
        </span>
      )}
      <span
        className={cn(
          "rounded-full px-2.5 py-1 font-mono text-[10.5px] font-medium uppercase tracking-[0.1em]",
          STATUS_STYLE[r.status] ?? STATUS_STYLE.pending,
        )}
      >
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
            <CandidateGrid
              candidates={r.candidates}
              onChoose={(d) => onPick(r.candidates!.find((c) => c.domain === d)!)}
            />
          </div>
        )}
      </li>
    );
  }
  return <li title={r.error_message ?? undefined}>{content}</li>;
}
