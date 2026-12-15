"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Moon, Plus, Settings, Sun } from "lucide-react";
import { TechJaysLogo } from "@/components/brand/logos";
import { Button } from "@/components/ui/button";
import { cn, timeAgo } from "@/lib/utils";

export interface LastLookup {
  status: string;
  created_at: string;
}

const OK = new Set(["done", "partial", "needs_choice", "not_found"]);

/** Frosted header in the TechJays deck style: logo and title on the left, status and actions on the right. */
export function TopBar({ last }: { last: LastLookup | null }) {
  const path = usePathname();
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
          <span className="shrink-0">
            <TechJaysLogo variant="black" className="h-7 transition-transform duration-300 ease-brand group-hover:scale-[1.03] dark:hidden" />
            <TechJaysLogo variant="white" className="hidden h-7 transition-transform duration-300 ease-brand group-hover:scale-[1.03] dark:block" />
            <span className="mt-0.5 hidden pl-[38px] text-[9.5px] font-medium text-ink-muted sm:block">The AI Reimagination Company</span>
          </span>
          <span className="hidden h-9 w-px bg-line sm:block" aria-hidden />
          <span className="min-w-0">
            <span className="block truncate font-heading text-lg font-extrabold leading-tight text-ink md:text-xl">
              Value<span className="text-accent-ink">Sight</span>
            </span>
            <span className="block truncate text-xs text-ink-muted md:text-sm">Prospect lookup &amp; ROI calculator</span>
          </span>
        </Link>

        <div className="ml-auto flex flex-wrap items-center gap-2 md:gap-2.5">
          <span className="hidden h-9 items-center gap-2 rounded-full border border-line bg-card/70 px-3.5 text-xs text-ink-muted md:inline-flex md:text-sm">
            <span className={cn("relative flex h-2 w-2")} aria-hidden>
              {ok && <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-good/50 motion-reduce:hidden" />}
              <span className={cn("relative inline-flex h-2 w-2 rounded-full", ok ? "bg-good" : "bg-bad")} />
            </span>
            {statusText}
          </span>
          <button
            onClick={toggleTheme}
            className="rounded-btn p-2 text-ink-muted transition duration-200 ease-brand hover:bg-tile hover:text-ink active:scale-95"
            aria-label="Toggle dark theme"
          >
            {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
          <Button asChild variant="band" size="md" className={cn(path === "/settings" && "border-accent/50 text-accent-ink")}>
            <Link href="/settings">
              <Settings className="h-4 w-4" /> Settings
            </Link>
          </Button>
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
