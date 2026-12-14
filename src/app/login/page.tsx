"use client";
import { useState, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { TechJaysLogo, PoweredByDrg } from "@/components/brand/logos";

function LoginForm() {
  const params = useSearchParams();
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">(params.get("error") ? "error" : "idle");
  const [message, setMessage] = useState(params.get("error") ? "That sign-in link has expired. Request a new one." : "");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setState("sending");
    const supabase = createClient();
    const site = process.env.NEXT_PUBLIC_SITE_URL || window.location.origin;
    const next = params.get("next") || "/";
    const { error } = await supabase.auth.signInWithOtp({
      email: email.trim(),
      options: { emailRedirectTo: `${site}/auth/callback?next=${encodeURIComponent(next)}`, shouldCreateUser: true },
    });
    if (error) {
      setState("error");
      setMessage(error.message);
    } else {
      setState("sent");
    }
  }

  return (
    <div className="card w-full max-w-sm">
      <h1 className="font-heading text-2xl font-bold text-ink">Sign in</h1>
      <p className="mt-1 text-sm text-ink-muted">We&apos;ll email you a one-time sign-in link.</p>
      {state === "sent" ? (
        <p className="mt-6 rounded-btn bg-tj-blue/10 p-4 text-sm text-ink">
          Check <strong>{email}</strong> for your sign-in link. You can close this tab.
        </p>
      ) : (
        <form onSubmit={submit} className="mt-6 space-y-3">
          <label className="section-label block" htmlFor="email">Work email</label>
          <input
            id="email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@techjays.com"
            className="h-11 w-full rounded-btn border border-line bg-card px-3 text-ink outline-none focus:border-tj-blue focus:ring-2 focus:ring-tj-blue/30"
          />
          <Button type="submit" className="w-full" disabled={state === "sending"}>
            {state === "sending" ? "Sending…" : "Email me a link"}
          </Button>
          {state === "error" && <p className="text-sm text-bad">{message}</p>}
        </form>
      )}
    </div>
  );
}

export default function LoginPage() {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="flex h-16 items-center justify-between bg-tj-navy px-6">
        <TechJaysLogo />
        <PoweredByDrg />
      </header>
      <main className="flex flex-1 items-center justify-center p-6">
        <Suspense>
          <LoginForm />
        </Suspense>
      </main>
    </div>
  );
}
