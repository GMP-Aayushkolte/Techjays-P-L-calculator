"use client";
import Link from "next/link";
import { useState } from "react";
import { Building2 } from "lucide-react";
import { cn, timeAgo } from "@/lib/utils";
import { CandidateGrid } from "./candidate-grid";
import type { RecentLookup } from "./types";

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

const TABS = [
  { key: "all", label: "All", match: () => true },
  { key: "ready", label: "Ready", match: (r: RecentLookup) => r.status === "done" || r.status === "partial" },
  { key: "choice", label: "Pick a company", match: (r: RecentLookup) => r.status === "needs_choice" },
  { key: "not_found", label: "Not found", match: (r: RecentLookup) => r.status === "not_found" },
  { key: "error", label: "Failed", match: (r: RecentLookup) => r.status === "error" },
] as const;

// A fixed-length list with page buttons instead of one long scroll.
const PER_PAGE = 30;

/** Everyone's lookups, one row per company, filtered by outcome or text. */
export function RecentLookups({
  recent,
  onChoose,
}: {
  recent: RecentLookup[];
  /** A company was picked for a lookup that matched several. */
  onChoose: (input: string, domain: string) => void;
}) {
  const [tab, setTab] = useState<(typeof TABS)[number]["key"]>("all");
  const [filter, setFilter] = useState("");
  const [page, setPage] = useState(0);
  const f = filter.trim().toLowerCase();
  const active = TABS.find((t) => t.key === tab)!;
  const shown = group(
    recent.filter(
      (r) =>
        active.match(r) &&
        (!f || [r.raw_input, r.company?.name, r.company?.domain].some((v) => v?.toLowerCase().includes(f))),
    ),
  );
  const pages = Math.max(1, Math.ceil(shown.length / PER_PAGE));
  const at = Math.min(page, pages - 1);
  const pageRows = shown.slice(at * PER_PAGE, at * PER_PAGE + PER_PAGE);

  return (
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
          {recent.length === 0 ? "No lookups yet. Search for a prospect to get started." : "Nothing matches this view."}
        </p>
      ) : (
        <>
          <ul className="divide-y divide-line border-t border-line">
            {pageRows.map(({ r, count }) => (
              <RecentRow key={r.id} r={r} count={count} onChoose={(domain) => onChoose(r.raw_input, domain)} />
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
  );
}

/** What was typed, reduced to the thing looked up: a LinkedIn profile, an email, a domain, else the words. */
function inputKey(raw: string) {
  const t = raw.toLowerCase();
  const m =
    t.match(/linkedin\.com\/(?:in|company|pub)\/[^/?#\s]+/) ??
    t.match(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/) ??
    t.match(/(?:[a-z0-9-]+\.)+[a-z]{2,}/);
  return m ? m[0] : t.replace(/\s+/g, " ").trim();
}

/**
 * One row per company: every lookup that found the same company is grouped under its latest one.
 * Lookups without a company (not found, pick a company, failed) group by what was typed and their status.
 * The list comes newest first, so the first lookup of each group is the latest.
 */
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

function RecentRow({ r, count, onChoose }: { r: RecentLookup; count: number; onChoose: (domain: string) => void }) {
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
            <CandidateGrid candidates={r.candidates} onChoose={onChoose} />
          </div>
        )}
      </li>
    );
  }
  return <li title={r.error_message ?? undefined}>{content}</li>;
}
