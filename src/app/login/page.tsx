import type { Metadata } from "next";
import Link from "next/link";
import { TechjaysLockup } from "@/components/brand/logos";
import { emailSettings } from "@/lib/services/email";
import { fixedCodeHash } from "@/lib/services/login-code";
import { safeNext, staffDomains } from "@/lib/staff";
import { LoginForm } from "./login-form";

/** The two extra tags show, without signing in, which build is running and whether it can send email. */
export const generateMetadata = async (): Promise<Metadata> => ({
  title: "Sign in · Techjays ValueSight",
  robots: { index: false, follow: false },
  other: {
    "build-commit": process.env.BUILD_COMMIT ?? "local",
    "email-missing": await emailSettings().then(
      (s) => ("missing" in s ? s.missing : "ready"),
      () => "unknown",
    ),
  },
});

export const dynamic = "force-dynamic";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  const fixed = await fixedCodeHash().then(Boolean, () => false);
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-bg px-5 py-10 text-ink">
      <div className="w-full max-w-sm">
        <TechjaysLockup className="h-10" />
        <section className="mt-6 rounded-card border border-line bg-card p-6">
          <p className="section-label">Staff only</p>
          <h1 className="mt-2 font-heading text-2xl font-bold">Sign in to ValueSight</h1>
          <LoginForm next={safeNext(next)} domain={staffDomains()[0]} fixed={fixed} />
          <p className="mt-4 text-xs text-ink-muted">
            {fixed
              ? "For Techjays staff. Use your work email and the team's sign-in code."
              : "For Techjays staff. We email you a one-time code, so there is no password."}
          </p>
        </section>
        <Link href="/privacy" className="mt-4 inline-block text-xs text-ink-muted underline-offset-2 hover:underline">
          Privacy notice
        </Link>
      </div>
    </main>
  );
}
