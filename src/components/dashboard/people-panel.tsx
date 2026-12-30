"use client";
import { useEffect, useRef, useState } from "react";
import { Loader2, Search, X } from "lucide-react";
import { cn, fmt } from "@/lib/utils";
import { DEPARTMENTS } from "@/lib/fields";
import type { PeoplePage, Person } from "@/app/api/sessions/[id]/people/route";

const DEPT_LABEL: Record<string, string> = {
  ...Object.fromEntries(DEPARTMENTS.map((d) => [d.key, d.label])),
  dept_other: "Other",
};
const PAGE = 50;
const SOURCE: Record<string, string> = { a: "Apollo", m: "MoltSets", c: "Clay" };

const titleCase = (s: string) =>
  s
    .replace(/\b([a-z])/g, (m) => m.toUpperCase())
    .replace(/\b(Of|And|The|For|To|In|At)\b/g, (m) => m.toLowerCase())
    .replace(/^./, (c) => c.toUpperCase());
const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w.charAt(0).toUpperCase())
    .join("");

async function fetchPeople(sessionId: string, search: Record<string, string>): Promise<PeoplePage> {
  const res = await fetch(`/api/sessions/${sessionId}/people?${new URLSearchParams(search)}`, { cache: "no-store" });
  if (!res.ok) throw new Error(String(res.status));
  return res.json();
}

/** The LinkedIn mark, drawn: the icon set has no brand icons. */
function InMark({ muted }: { muted?: boolean }) {
  return (
    <span
      aria-hidden
      className={cn(
        "inline-flex h-5 w-5 items-center justify-center rounded-[4px] text-[11px] font-bold leading-none",
        muted ? "border border-line text-ink-muted" : "bg-[#0A66C2] text-white",
      )}
    >
      in
    </span>
  );
}

/**
 * Everyone counted in the staff numbers, each person once: name, job title, department and LinkedIn.
 * Searchable, filtered by department, and loaded 50 at a time from the server.
 */
export function PeoplePanel({
  sessionId,
  company,
  dept,
  onDept,
  preview,
  refreshKey,
  counting,
  quickOnly,
  onCount,
}: {
  sessionId: string;
  company: string;
  dept: string;
  onDept: (dept: string) => void;
  /** Local preview: made-up people. */
  preview?: boolean;
  /** Changes when a new staff count lands: the list reloads. */
  refreshKey?: string;
  /** A staff count is still running for this lookup. */
  counting?: boolean;
  /** Only the quick department totals came in, not the full count that carries the names. */
  quickOnly?: boolean;
  /** Starts the full count. */
  onCount?: () => Promise<void>;
}) {
  const [q, setQ] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState<PeoplePage | null>(null);
  const [items, setItems] = useState<Person[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [starting, setStarting] = useState(false);
  const req = useRef(0);

  // Wait for a pause in typing before searching.
  useEffect(() => {
    const t = setTimeout(() => setQuery(q.trim()), 250);
    return () => clearTimeout(t);
  }, [q]);

  async function load(offset: number) {
    const n = ++req.current;
    setLoading(true);
    setFailed(false);
    try {
      const data = preview
        ? (await import("@/lib/samples/sample-people")).samplePeople(query, dept, offset, PAGE)
        : await fetchPeople(sessionId, { q: query, dept, offset: String(offset), limit: String(PAGE) });
      if (n !== req.current) return;
      setPage(data);
      setItems((prev) => (offset === 0 ? data.people : [...prev, ...data.people]));
    } catch {
      if (n === req.current) setFailed(true);
    } finally {
      if (n === req.current) setLoading(false);
    }
  }

  useEffect(() => {
    load(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionId, query, dept, refreshKey]);

  const total = page?.total ?? 0;
  const deptOptions = Object.entries(page?.byDept ?? {}).sort((a, b) => b[1] - a[1]);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="space-y-2.5 border-b border-line px-5 py-3">
        <div className="flex items-baseline justify-between gap-3">
          <p className="flex items-center gap-2 font-mono text-[10.5px] font-medium uppercase tracking-[0.14em] text-ink-muted">
            People found
            {counting && (
              <span className="inline-flex items-center gap-1 rounded-full bg-tile px-2 py-0.5 normal-case tracking-normal text-ink">
                <Loader2 className="h-3 w-3 animate-spin" /> Counting, updates on its own
              </span>
            )}
          </p>
          {page && total > 0 && (
            <p className="text-[11px] text-ink-muted">
              {fmt.int(total)} people · {fmt.int(page.withLinkedIn)} with a LinkedIn profile
            </p>
          )}
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          <label className="relative min-w-0 flex-1">
            <span className="sr-only">Search by name, job title or country</span>
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search name, job title or country"
              className="h-9 w-full rounded-btn border border-line bg-bg pl-8 pr-8 text-sm text-ink outline-none transition focus:border-accent/60 focus:ring-2 focus:ring-accent/20"
            />
            {q && (
              <button
                type="button"
                onClick={() => setQ("")}
                aria-label="Clear the search"
                className="absolute right-2 top-1/2 -translate-y-1/2 text-ink-muted hover:text-ink"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </label>
          <select
            value={dept}
            onChange={(e) => onDept(e.target.value)}
            aria-label="Department"
            className="h-9 rounded-btn border border-line bg-bg px-2.5 text-sm text-ink outline-none focus:border-accent/60 sm:w-[200px]"
          >
            <option value="">All departments</option>
            {deptOptions.map(([k, n]) => (
              <option key={k} value={k}>
                {DEPT_LABEL[k] ?? k} ({fmt.int(n)})
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="max-h-[560px] min-h-[240px] flex-1 overflow-y-auto lg:max-h-none lg:min-h-0">
        {failed ? (
          <p className="p-5 text-sm text-ink-muted">
            Could not load the people list.{" "}
            <button type="button" className="font-semibold text-accent-ink hover:underline" onClick={() => load(0)}>
              Try again
            </button>
          </p>
        ) : page && total === 0 && !loading ? (
          <div className="p-5 text-sm text-ink-muted">
            {counting ? (
              <>
                <p className="font-semibold text-ink">Counting the people at {company}…</p>
                <p className="mt-1">
                  Apollo, MoltSets and OpenAI take 1 to 5 minutes, or up to 30 for very large companies. The list and
                  the staff numbers fill in here on their own.
                </p>
              </>
            ) : (
              <>
                <p className="font-semibold text-ink">No names yet for {company}</p>
                <p className="mt-1">
                  {quickOnly
                    ? "The full count, which brings the names, has not come in. The staff numbers here are from a quick first count that covers only some departments. Counting the people is free and takes a few minutes."
                    : "No people were found, or the last count is older than the people list. Click Refresh at the top to count again."}
                </p>
                {quickOnly && onCount && (
                  <button
                    type="button"
                    disabled={starting}
                    onClick={async () => {
                      setStarting(true);
                      await onCount();
                      setStarting(false);
                    }}
                    className="mt-3 rounded-btn border border-line bg-card px-3.5 py-2 text-xs font-semibold text-ink transition hover:border-accent/50 hover:text-accent-ink disabled:opacity-60"
                  >
                    {starting ? "Starting…" : "Count the people"}
                  </button>
                )}
              </>
            )}
          </div>
        ) : page && page.matched === 0 && !loading ? (
          <p className="p-5 text-sm text-ink-muted">
            Nobody matches{query ? ` “${query}”` : ""}
            {dept ? ` in ${DEPT_LABEL[dept]}` : ""}.
          </p>
        ) : (
          <ul className="divide-y divide-line">
            {items.map((p, i) => (
              <li
                key={`${p.name}-${p.title}-${i}`}
                className="flex items-center gap-3 px-5 py-2 transition-colors hover:bg-bg/60"
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-tile text-[11px] font-bold text-ink-muted">
                  {initials(p.name)}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] font-semibold leading-tight text-ink">{p.name}</p>
                  <p className="truncate text-[11px] leading-tight text-ink-muted">
                    {p.title ? titleCase(p.title) : "No job title"}
                    <span className="mx-1">·</span>
                    {DEPT_LABEL[p.dept] ?? "Other"}
                    {p.country && (
                      <>
                        <span className="mx-1">·</span>
                        <span className="text-ink">{p.country}</span>
                      </>
                    )}
                  </p>
                </div>
                <span
                  className="hidden shrink-0 text-[10px] text-ink-muted sm:inline"
                  title="Sources that list this person"
                >
                  {[...p.src]
                    .map((s) => SOURCE[s])
                    .filter(Boolean)
                    .join(" · ")}
                </span>
                {p.url ? (
                  <a
                    href={p.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    title={`${p.name} on LinkedIn`}
                    aria-label={`${p.name} on LinkedIn`}
                    className="shrink-0 rounded transition hover:-translate-y-px hover:opacity-90"
                  >
                    <InMark />
                  </a>
                ) : (
                  <a
                    href={`https://www.linkedin.com/search/results/people/?keywords=${encodeURIComponent(`${p.name.replace(/ [A-Z]\.$/, "")} ${company}`)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    title="No profile link from the sources: search LinkedIn"
                    aria-label={`Search LinkedIn for ${p.name}`}
                    className="shrink-0 rounded opacity-70 transition hover:opacity-100"
                  >
                    <InMark muted />
                  </a>
                )}
              </li>
            ))}
          </ul>
        )}
        {loading && (
          <p className="flex items-center gap-2 px-5 py-3 text-xs text-ink-muted">
            <Loader2 className="h-3.5 w-3.5 animate-spin" /> Loading people…
          </p>
        )}
        {!loading && page && items.length < page.matched && (
          <div className="px-5 py-3">
            <button
              type="button"
              onClick={() => load(items.length)}
              className="w-full rounded-btn border border-line bg-card py-2 text-xs font-semibold text-ink transition hover:border-accent/50 hover:text-accent-ink"
            >
              Show more ({fmt.int(page.matched - items.length)} left)
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
