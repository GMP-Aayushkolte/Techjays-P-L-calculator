"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Moon, Plus, Settings, Sun } from "lucide-react";
import { PoweredByDrg, TechJaysLogo } from "@/components/brand/logos";
import { Button } from "@/components/ui/button";
import { cn, timeAgo } from "@/lib/utils";

export interface LastLookup {
  status: string;
  created_at: string;
}

const OK = new Set(["done", "partial", "needs_choice", "not_found"]);

/** Black header band in the DRG dashboard style: logo and title on the left, status and actions on the right. */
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
    <header className="bg-tj-navy text-white">
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center gap-x-6 gap-y-4 px-4 py-5 md:px-8 md:py-6">
        <Link href="/" className="flex min-w-0 items-center gap-4" aria-label="TechJays ROI Calculator home">
          <TechJaysLogo className="h-7 shrink-0" />
          <span className="hidden h-9 w-px bg-white/20 sm:block" aria-hidden />
          <span className="min-w-0">
            <span className="block truncate font-heading text-lg font-extrabold leading-tight md:text-xl">Prospect lookup &amp; ROI calculator</span>
            <span className="block truncate text-xs text-white/60 md:text-sm">
              TechJays · Company lookup · Year-1 ROI &amp; payback
            </span>
          </span>
        </Link>

        <div className="ml-auto flex flex-wrap items-center gap-2.5 md:gap-3">
          <PoweredByDrg className="mr-2 hidden lg:inline-flex" />
          <span className="inline-flex h-9 items-center gap-2 rounded-full bg-white/10 px-3.5 text-xs text-white/80 md:text-sm">
            <span className={cn("h-2 w-2 rounded-full", ok ? "bg-accent" : "bg-bad")} aria-hidden />
            {statusText}
          </span>
          <button onClick={toggleTheme} className="rounded-btn p-2 text-white/70 hover:text-white" aria-label="Toggle dark theme">
            {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
          <Button asChild variant="band" size="md" className={cn(path === "/settings" && "bg-white/10")}>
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
