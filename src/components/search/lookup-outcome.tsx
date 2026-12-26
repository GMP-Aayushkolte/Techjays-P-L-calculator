"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AlertTriangle, ArrowRight, Info } from "lucide-react";
import { StepProgress, WorkingBar } from "@/components/motion/motion";
import { Button } from "@/components/ui/button";
import { detectInput } from "@/lib/input-kind";
import { cn } from "@/lib/utils";
import { CandidateGrid } from "./candidate-grid";
import type { LookupResponse } from "./types";

/** Shown while n8n looks the prospect up. */
export function LookupProgress() {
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

/** Every answer but a finished lookup: companies to pick from, nothing found, or what went wrong. */
export function LookupOutcome({
  result,
  lastInput,
  onChoose,
}: {
  result: Exclude<LookupResponse, { status: "done" }>;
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
