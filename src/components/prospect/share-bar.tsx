"use client";
import { useState } from "react";
import { Check, Link2, Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DemoEmail } from "@/components/ui/demo-email";
import type { DemoEmail as DemoEmailData } from "@/lib/share-text";

const FIELD =
  "mt-1 h-10 w-full rounded-lg border border-[#191A42]/20 bg-white px-3 text-deck-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4048C8]";

type Kind = "email" | "link";
type Done = { kind: Kind; to: string; url: string; copied: boolean; demo?: DemoEmailData };

/** "Send by email" and "Copy link" above the CXO summary. */
export function ShareBar({ token, ready }: { token: string; ready?: () => Promise<boolean> }) {
  const [open, setOpen] = useState<Kind | null>(null);
  const [sender, setSender] = useState("");
  const [to, setTo] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<Done | null>(null);

  const show = (kind: Kind) => {
    setOpen(open === kind ? null : kind);
    setTo("");
    setError(null);
    setDone(null);
  };

  const submit = async (kind: Kind) => {
    setBusy(true);
    setError(null);
    setDone(null);
    try {
      // The server shares what is saved, so the latest changes must be there first.
      if (ready && !(await ready())) throw new Error("Your changes aren't saved yet, so this can't be shared.");
      const res = await fetch(`/api/shares/${token}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ kind, sender, to }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error ?? "Sharing isn't working right now. Try again later.");
      const copied = kind === "link" && (await copy(body.url));
      setDone({ kind, to: to.trim(), url: body.url, copied, demo: body.demo });
      setTo("");
    } catch (e) {
      setError(e instanceof TypeError ? "No connection. Check your internet and try again." : (e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section aria-label="Share this summary" className="no-print rounded-[28px] bg-white p-5 md:px-8">
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="mr-auto text-base font-bold text-deck-ink">Share this summary</h2>
        <Button variant="cta" aria-expanded={open === "email"} onClick={() => show("email")}>
          <Mail className="h-4 w-4" aria-hidden /> Send by email
        </Button>
        <Button
          variant="outline"
          className="border-[#191A42]/20 bg-white text-deck-ink"
          aria-expanded={open === "link"}
          onClick={() => show("link")}
        >
          <Link2 className="h-4 w-4" aria-hidden /> Copy link
        </Button>
      </div>
      {open && (
        <form
          key={open}
          className="mt-4 flex flex-wrap items-end gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            void submit(open);
          }}
        >
          <label className="min-w-[200px] flex-1 text-sm font-medium text-deck-ink">
            Your name
            <input
              value={sender}
              onChange={(e) => setSender(e.target.value)}
              required
              maxLength={60}
              autoComplete="name"
              className={FIELD}
            />
          </label>
          <label className="min-w-[200px] flex-1 text-sm font-medium text-deck-ink">
            {open === "email" ? "Their email" : "Who is it for? (optional)"}
            <input
              value={to}
              onChange={(e) => setTo(e.target.value)}
              type={open === "email" ? "email" : "text"}
              required={open === "email"}
              maxLength={open === "email" ? 200 : 60}
              autoComplete="off"
              className={FIELD}
            />
          </label>
          <Button type="submit" variant="cta" disabled={busy}>
            {open === "email" ? (busy ? "Sending…" : "Send") : busy ? "Making the link…" : "Make link and copy it"}
          </Button>
        </form>
      )}
      {error && (
        <p role="alert" className="mt-3 text-sm font-semibold text-bad">
          {error}
        </p>
      )}
      {done?.demo && (
        <div className="mt-3">
          <DemoEmail {...done.demo} />
        </div>
      )}
      {done && !done.demo && (
        <div role="status" className="mt-3 text-sm text-deck-ink">
          <p className="flex items-center gap-2 font-semibold">
            <Check className="h-4 w-4 text-[#4048C8]" aria-hidden />
            {done.kind === "email" ? `Sent to ${done.to}` : done.copied ? "Link copied" : "Copy this link:"}
          </p>
          {done.kind === "link" && (
            <input
              readOnly
              value={done.url}
              aria-label="Link to the summary"
              onFocus={(e) => e.target.select()}
              className={FIELD}
            />
          )}
        </div>
      )}
      {open && (
        <p className="mt-3 text-xs text-deck-ink/60">
          They see this summary with the numbers as they are now, not the calculator. Your Techjays contact can see who
          it was shared with and when it was opened.
        </p>
      )}
    </section>
  );
}

async function copy(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false; // blocked by the browser: the link is shown to copy by hand
  }
}
