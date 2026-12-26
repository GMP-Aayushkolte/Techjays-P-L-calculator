"use client";
import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { login, type LoginState } from "./actions";

const FIELD =
  "mt-1.5 h-11 w-full rounded-btn border border-line bg-bg px-3 text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent";

export function LoginForm({ next, domain, fixed }: { next: string; domain: string; fixed: boolean }) {
  const [state, action, pending] = useActionState<LoginState, FormData>(login, { step: "email", email: "" });
  const message = state.error ? (
    <p role="alert" className="text-sm text-bad">
      {state.error}
    </p>
  ) : state.notice ? (
    <p role="status" className="text-sm text-ink-muted">
      {state.notice}
    </p>
  ) : null;

  if (state.step === "email")
    return (
      <form key="email" action={action} className="mt-6 space-y-4">
        <label className="block text-sm font-medium text-ink">
          Work email
          <input
            key={state.email}
            name="email"
            type="email"
            autoComplete="email"
            required
            autoFocus
            placeholder={`name@${domain}`}
            defaultValue={state.email}
            className={FIELD}
          />
        </label>
        {fixed && (
          <label className="block text-sm font-medium text-ink">
            Sign-in code
            <input type="hidden" name="next" value={next} />
            <input name="code" type="password" autoComplete="current-password" required className={FIELD} />
          </label>
        )}
        {message}
        <Button
          type="submit"
          name="intent"
          value={fixed ? "verify" : "send"}
          size="lg"
          className="w-full"
          disabled={pending}
        >
          {fixed ? (pending ? "Checking…" : "Sign in") : pending ? "Sending…" : "Email me a code"}
        </Button>
      </form>
    );

  return (
    <div className="mt-6">
      <p className="text-sm text-ink-muted">
        Enter the code we emailed to <strong className="font-semibold text-ink">{state.email}</strong>.
      </p>
      <form key="code" action={action} className="mt-4 space-y-4">
        <input type="hidden" name="next" value={next} />
        <input type="hidden" name="email" value={state.email} />
        <label className="block text-sm font-medium text-ink">
          Sign-in code
          <input
            name="code"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={12}
            required
            autoFocus
            className={`${FIELD} text-lg tracking-[0.3em]`}
          />
        </label>
        {message}
        <Button type="submit" name="intent" value="verify" size="lg" className="w-full" disabled={pending}>
          {pending ? "Checking…" : "Sign in"}
        </Button>
      </form>
      <form action={action} className="mt-3 flex justify-between">
        <input type="hidden" name="email" value={state.email} />
        <Button type="submit" name="intent" value="send" variant="link" size="sm" disabled={pending}>
          Send a new code
        </Button>
        <Button type="submit" name="intent" value="restart" variant="link" size="sm" disabled={pending}>
          Use another email
        </Button>
      </form>
    </div>
  );
}
