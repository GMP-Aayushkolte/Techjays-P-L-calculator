"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Check, Copy, ExternalLink, Link2, Loader2, Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DemoEmail } from "@/components/ui/demo-email";
import type { DemoEmail as DemoEmailData } from "@/lib/share-text";
import type { ProspectLink } from "@/lib/services/prospect-links";
import { cn } from "@/lib/utils";
import type { SessionApi } from "./use-session";

type Reply = { links?: ProspectLink[]; link?: ProspectLink; sent?: string; demo?: DemoEmailData; error?: string };

/** Makes private links for the prospect, and switches them off. */
export function SharePanel({ api }: { api: SessionApi }) {
  const url = `/api/sessions/${api.data.session.id}/links`;
  const [links, setLinks] = useState<ProspectLink[] | null>(null);
  const [recipient, setRecipient] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState<string | null>(null);
  const [demo, setDemo] = useState<DemoEmailData | null>(null);
  const [copied, setCopied] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    call(url).then((r) => {
      if (!live) return;
      setLinks(r.links ?? []);
      setError(r.error ?? null);
    });
    return () => {
      live = false;
    };
  }, [url]);

  const copy = async (link: ProspectLink) => {
    try {
      await navigator.clipboard.writeText(window.location.origin + link.path);
      setCopied(link.id);
    } catch {
      setError(`Copy this link: ${window.location.origin}${link.path}`);
    }
  };

  async function create(send: boolean) {
    setBusy(send ? "send" : "copy");
    setError(null);
    setSent(null);
    setDemo(null);
    const r = await call(url, "POST", { recipient, send });
    setBusy(null);
    if (!r.link) return setError(r.error ?? "Could not make the link.");
    setLinks((l) => [r.link!, ...(l ?? [])]);
    setRecipient("");
    if (!send) return copy(r.link);
    setSent(r.sent ?? null);
    setDemo(r.demo ?? null);
  }

  async function toggle(link: ProspectLink) {
    setBusy(link.id);
    setError(null);
    const r = await call(url, "PATCH", { link_id: link.id, active: !link.active });
    setBusy(null);
    if (!r.link) return setError(r.error ?? "Could not change the link.");
    setLinks((l) => (l ?? []).map((x) => (x.id === link.id ? r.link! : x)));
  }

  const noValue = api.result.costSavings <= 0;
  return (
    <div className="space-y-6">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void create(true);
        }}
        className="space-y-3"
      >
        <label className="block text-sm font-medium text-ink">
          Prospect&apos;s email
          <input
            value={recipient}
            onChange={(e) => setRecipient(e.target.value)}
            maxLength={120}
            type="email"
            required
            autoComplete="off"
            placeholder="name@company.com"
            className="mt-1.5 h-10 w-full rounded-btn border border-line bg-bg px-3 text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          />
        </label>
        <div className="flex gap-2">
          <Button type="submit" variant="cta" className="flex-1" disabled={busy !== null || api.saving || noValue}>
            {busy === "send" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Mail className="h-4 w-4" />}
            {busy === "send" ? "Sending…" : "Send"}
          </Button>
          <Button
            variant="outline"
            type="button"
            className="flex-1"
            onClick={() => void create(false)}
            disabled={busy !== null || api.saving || noValue}
          >
            {busy === "copy" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Link2 className="h-4 w-4" />}
            Copy link
          </Button>
        </div>
        {demo && <DemoEmail {...demo} />}
        {sent && (
          <p role="status" className="flex items-center gap-1.5 text-sm font-semibold text-good">
            <Check className="h-4 w-4" aria-hidden /> Sent to {sent}
          </p>
        )}
        <p className="text-xs text-ink-muted">
          {noValue
            ? "There are no savings to show yet. Fill in the staff numbers first."
            : "Send emails them a private link. Copy link makes one for you to send yourself; the email is optional. The link shows the numbers as they are now. If you change the calculator later, create a new link. The prospect can change numbers on their link, and yours stay as they are. If you open the link and change something, it changes for them too."}
        </p>
      </form>

      {error && (
        <p role="alert" className="break-words text-sm text-bad">
          {error}
        </p>
      )}

      <div>
        <p className="section-label">Links for {api.data.company.name}</p>
        {!!links?.length && (
          <Link
            href={`/shares?session=${api.data.session.id}`}
            className="mt-2 inline-block text-sm font-semibold text-accent-ink underline-offset-4 hover:underline"
          >
            See who opened and shared them
          </Link>
        )}
        {links === null ? (
          <p className="mt-3 text-sm text-ink-muted">Loading…</p>
        ) : links.length === 0 ? (
          <p className="mt-3 text-sm text-ink-muted">No links yet.</p>
        ) : (
          <ul className="mt-2 divide-y divide-line">
            {links.map((link) => (
              <li key={link.id} className="py-3">
                <div className="flex items-baseline justify-between gap-3">
                  <p className="min-w-0 truncate text-sm font-semibold text-ink">{link.recipient ?? "No name"}</p>
                  <span className={cn("shrink-0 text-xs font-semibold", link.active ? "text-good" : "text-ink-muted")}>
                    {link.active ? "On" : "Switched off"}
                  </span>
                </div>
                <p className="text-xs text-ink-muted">
                  {new Date(link.created_at).toLocaleString()}
                  {link.created_by && ` · ${link.created_by}`}
                </p>
                {link.edited_at && (
                  <p className="mt-0.5 text-xs font-semibold text-accent-ink">
                    Numbers changed on the link · {new Date(link.edited_at).toLocaleString()}
                  </p>
                )}
                <div className="mt-2 flex flex-wrap gap-2">
                  {link.active && (
                    <>
                      <Button variant="outline" size="sm" onClick={() => copy(link)}>
                        {copied === link.id ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                        {copied === link.id ? "Copied" : "Copy"}
                      </Button>
                      <Button asChild variant="outline" size="sm">
                        <a href={link.path} target="_blank" rel="noreferrer">
                          <ExternalLink className="h-4 w-4" /> Open
                        </a>
                      </Button>
                    </>
                  )}
                  <Button variant="ghost" size="sm" onClick={() => toggle(link)} disabled={busy !== null}>
                    {link.active ? "Switch off" : "Switch on"}
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

async function call(url: string, method = "GET", body?: unknown): Promise<Reply> {
  try {
    const res = await fetch(url, {
      method,
      cache: "no-store",
      ...(body !== undefined && { headers: { "content-type": "application/json" }, body: JSON.stringify(body) }),
    });
    return (await res.json()) as Reply;
  } catch {
    return { error: "Could not reach the server. Try again." };
  }
}
