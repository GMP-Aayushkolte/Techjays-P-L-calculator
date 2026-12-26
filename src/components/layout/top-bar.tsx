"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { LogOut, Moon, Plus, Share2, Sun } from "lucide-react";
import { TechjaysLockup } from "@/components/brand/logos";
import { Button } from "@/components/ui/button";
import { signOut } from "@/app/login/actions";
import { cn, timeAgo } from "@/lib/utils";

export interface LastLookup {
  status: string;
  created_at: string;
}

const OK = new Set(["done", "partial", "needs_choice", "not_found"]);

/** Frosted header in the Techjays deck style: logo and title on the left, status and actions on the right. */
export function TopBar({ last, email }: { last: LastLookup | null; email: string }) {
  const [dark, setDark] = useState(false);
  useEffect(() => setDark(document.documentElement.classList.contains("dark")), []);

  function toggleTheme() {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle("dark", next);
    try {
      localStorage.setItem("tj-theme", next ? "dark" : "light");
    } catch {}
  }

  const ok = last ? OK.has(last.status) : true;
  const statusText = !last
    ? "No lookups yet"
    : last.status === "enriching" || last.status === "pending"
      ? `Lookup running · ${timeAgo(last.created_at)}`
      : `Last lookup ${ok ? "OK" : "failed"} · ${timeAgo(last.created_at)}`;

  return (
    <header className="z-30 border-b md:sticky md:top-0 border-line/70 bg-bg/75 backdrop-blur-xl supports-[backdrop-filter]:bg-bg/60">
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center gap-x-6 gap-y-3 px-4 py-3.5 md:px-8 md:py-4">
        <Link href="/" className="group flex min-w-0 items-center gap-4" aria-label="ValueSight home">
          <span className="shrink-0 transition-transform duration-300 ease-brand group-hover:scale-[1.03]">
            <TechjaysLockup className="h-9 md:h-10" />
          </span>
          <span className="hidden h-9 w-px bg-line sm:block" aria-hidden />
          <span className="min-w-0">
            <span className="block truncate font-heading text-lg font-bold leading-tight text-ink md:text-xl">
              Value<span className="text-accent-ink">Sight</span>
            </span>
            <span className="block truncate text-xs text-ink-muted md:text-sm">
              Prospect lookup &amp; ROI calculator
            </span>
          </span>
        </Link>

        <div className="ml-auto flex flex-wrap items-center gap-2 md:gap-2.5">
          <span className="hidden h-9 items-center gap-2 rounded-full border border-line bg-card/70 px-3.5 text-xs text-ink-muted md:inline-flex md:text-sm">
            <span className={cn("relative flex h-2 w-2")} aria-hidden>
              {ok && (
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-good/50 motion-reduce:hidden" />
              )}
              <span className={cn("relative inline-flex h-2 w-2 rounded-full", ok ? "bg-good" : "bg-bad")} />
            </span>
            <span suppressHydrationWarning>{statusText}</span>
          </span>
          <Button asChild variant="ghost">
            <Link href="/shares">
              <Share2 className="h-4 w-4" aria-hidden /> Sharing
            </Link>
          </Button>
          <button
            onClick={toggleTheme}
            className="rounded-btn p-2 text-ink-muted transition duration-200 ease-brand hover:bg-tile hover:text-ink active:scale-95"
            aria-label="Toggle dark theme"
          >
            {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
          <form action={signOut}>
            <button
              className="rounded-btn p-2 text-ink-muted transition duration-200 ease-brand hover:bg-tile hover:text-ink active:scale-95"
              aria-label={`Sign out ${email}`}
              title={`Sign out (${email})`}
            >
              <LogOut className="h-4 w-4" />
            </button>
          </form>
          <Button asChild size="md">
            <Link href="/">
              <Plus className="h-4 w-4" /> New lookup
            </Link>
          </Button>
        </div>
      </div>
    </header>
  );
}
