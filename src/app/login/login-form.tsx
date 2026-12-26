"use client";
import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { signIn, type LoginState } from "./actions";

const FIELD =
  "mt-1.5 h-11 w-full rounded-btn border border-line bg-bg px-3 text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent";

export function LoginForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState<LoginState, FormData>(signIn, {});
  return (
    <form action={action} className="mt-6 space-y-4">
      <input type="hidden" name="next" value={next} />
      <label className="block text-sm font-medium text-ink">
        Work email
        <input
          key={state.email}
          name="email"
          type="email"
          autoComplete="username"
          required
          autoFocus
          defaultValue={state.email}
          className={FIELD}
        />
      </label>
      <label className="block text-sm font-medium text-ink">
        Password
        <input name="password" type="password" autoComplete="current-password" required className={FIELD} />
      </label>
      {state.error && (
        <p role="alert" className="text-sm text-bad">
          {state.error}
        </p>
      )}
      <Button type="submit" size="lg" className="w-full" disabled={pending}>
        {pending ? "Signing in…" : "Sign in"}
      </Button>
    </form>
  );
}
