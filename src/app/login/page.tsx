import type { Metadata } from "next";
import Link from "next/link";
import { TechjaysLockup } from "@/components/brand/logos";
import { safeNext } from "@/lib/staff";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Sign in · Techjays ValueSight", robots: { index: false, follow: false } };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-bg px-5 py-10 text-ink">
      <div className="w-full max-w-sm">
        <TechjaysLockup className="h-10" />
        <section className="mt-6 rounded-card border border-line bg-card p-6">
          <p className="section-label">Staff only</p>
          <h1 className="mt-2 font-heading text-2xl font-bold">Sign in to ValueSight</h1>
          <LoginForm next={safeNext(next)} />
          <p className="mt-4 text-xs text-ink-muted">
            No account, or forgot your password? Ask your ValueSight administrator.
          </p>
        </section>
        <Link href="/privacy" className="mt-4 inline-block text-xs text-ink-muted underline-offset-2 hover:underline">
          Privacy notice
        </Link>
      </div>
    </main>
  );
}
