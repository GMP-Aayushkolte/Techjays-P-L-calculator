"use client";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Check, Loader2, Send, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { SessionApi } from "@/components/dashboard/use-session";

/**
 * "Send to a colleague": saves the calculator as it is and emails the filled-in CXO summary link from the
 * Techjays sales-support address. The email itself is sent by the server (/api/sessions/[id]/send).
 */
export function SendToColleague({ api, offline }: { api: SessionApi; offline: boolean }) {
  const [open, setOpen] = useState(false);
  const [to, setTo] = useState("");
  const [sender, setSender] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState("");
  const empty = api.result.costSavings <= 0;

  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [open]);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (offline) return setError("Preview only: sending needs the real database.");
    setState("sending");
    setError("");
    try {
      // Store anything still being typed first, so the email matches the screen.
      for (const [f, v] of Object.entries(api.drafts)) await api.commit(f, v);
      const res = await fetch(`/api/sessions/${api.data.session.id}/send`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ to, sender }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "The email could not be sent.");
      setState("sent");
    } catch (err) {
      setError((err as Error).message);
      setState("idle");
    }
  }

  return (
    <div className="relative">
      <Button variant="outline" size="md" onClick={() => setOpen((o) => !o)} aria-expanded={open} disabled={empty}>
        <Send className="h-4 w-4" /> Send to a colleague
      </Button>
      {open &&
        createPortal(
          // On top of the page (the header's entrance animation is its own layer): a centred dialog on a
          // laptop, a bottom sheet on a phone. Clicking outside or pressing Escape closes it.
          <div
            className="fixed inset-0 z-50 flex items-end justify-center bg-[#191A42]/35 p-3 sm:items-center"
            onClick={(e) => e.target === e.currentTarget && setOpen(false)}
          >
            <form
              onSubmit={send}
              role="dialog"
              aria-modal="true"
              aria-label="Send the CXO summary"
              className="w-full max-w-[380px] space-y-3 rounded-card border border-line bg-card p-5 shadow-[0_18px_50px_rgb(25_26_66/0.25)]"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-semibold text-ink">Send the CXO summary</p>
                  <p className="text-xs text-ink-muted">
                    Your colleague gets a link to this filled-in summary from Techjays sales support.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Close"
                  className="text-ink-muted hover:text-ink"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              {state === "sent" ? (
                <p className="flex items-center gap-2 text-sm font-semibold text-good">
                  <Check className="h-4 w-4" /> Sent to {to}.
                </p>
              ) : (
                <>
                  <label className="block text-sm">
                    <span className="mb-1 block font-medium text-ink">Colleague&apos;s email</span>
                    <input
                      type="email"
                      required
                      autoFocus
                      value={to}
                      onChange={(e) => setTo(e.target.value)}
                      placeholder="name@company.com"
                      className="h-10 w-full rounded-btn border border-line bg-card px-3 outline-none focus:border-accent"
                    />
                  </label>
                  <label className="block text-sm">
                    <span className="mb-1 block font-medium text-ink">Your name (optional)</span>
                    <input
                      value={sender}
                      onChange={(e) => setSender(e.target.value)}
                      maxLength={80}
                      placeholder="Shown in the email"
                      className="h-10 w-full rounded-btn border border-line bg-card px-3 outline-none focus:border-accent"
                    />
                  </label>
                  {error && <p className="text-sm text-bad">{error}</p>}
                  <Button type="submit" variant="cta" className="w-full" disabled={state === "sending"}>
                    {state === "sending" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                    Send
                  </Button>
                  <p className="text-[11px] leading-snug text-ink-muted">
                    The address is kept with the summary so sales can follow up. See the privacy notice.
                  </p>
                </>
              )}
            </form>
          </div>,
          document.body,
        )}
    </div>
  );
}
