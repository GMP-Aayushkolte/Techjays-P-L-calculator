"use client";
import { useEffect, useRef, useState, type ChangeEvent, type ReactNode } from "react";
import { Globe, Link2, Mail, Search } from "lucide-react";
import { ViewSwap } from "@/components/motion/reveal";
import { Button } from "@/components/ui/button";
import { detectInput } from "@/lib/input-kind";
import { cn } from "@/lib/utils";
import { LookupOutcome, LookupProgress } from "./lookup-outcome";
import { LookupResults } from "./lookup-results";
import { RecentLookups } from "./recent-lookups";
import type { LookupResponse, RecentLookup } from "./types";

interface Fields {
  email: string;
  linkedin: string;
  website: string;
}
const EMPTY: Fields = { email: "", linkedin: "", website: "" };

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
  return EMPTY;
}

export function SearchPanel({
  initialQuery,
  recent,
  tiles,
}: {
  initialQuery: string;
  recent: RecentLookup[];
  /** Shown between the search and the recent lookups. */
  tiles: ReactNode;
}) {
  const [fields, setFields] = useState<Fields>(() => fieldsFromQuery(initialQuery));
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<LookupResponse | null>(null);
  const [lastInput, setLastInput] = useState("");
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
  const set = (k: keyof Fields) => (e: ChangeEvent<HTMLInputElement>) =>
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
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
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
              Several fields filled? The most precise one is used: work email, then LinkedIn, then website.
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
          <LookupOutcome result={result} lastInput={lastInput} onChoose={(d) => lookup(lastInput, d)} />
        )}
      </ViewSwap>

      {tiles}

      <RecentLookups recent={recent} onChoose={lookup} />
    </div>
  );
}
