"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Moon, Search, Sun, LogOut, Settings } from "lucide-react";
import { TechJaysLogo, PoweredByDrg } from "@/components/brand/logos";
import { createClient } from "@/lib/supabase/client";

export function TopBar({ user }: { user: { email: string; full_name: string | null; role: string } }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [dark, setDark] = useState(false);
  const [menu, setMenu] = useState(false);
  useEffect(() => setDark(document.documentElement.classList.contains("dark")), []);

  function toggleTheme() {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle("dark", next);
    try {
      localStorage.setItem("tj-theme", next ? "dark" : "light");
    } catch {}
  }

  async function signOut() {
    await createClient().auth.signOut();
    router.push("/login");
  }

  const initials = (user.full_name || user.email)
    .split(/[\s@.]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((s) => s[0]!.toUpperCase())
    .join("");

  return (
    <header className="sticky top-0 z-30 bg-tj-navy text-white">
      <div className="mx-auto flex h-16 max-w-[1440px] items-center gap-4 px-4 md:px-6">
        <Link href="/" className="shrink-0" aria-label="TechJays ROI Calculator home">
          <TechJaysLogo />
        </Link>
        <form
          className="mx-auto hidden w-full max-w-xl md:block"
          onSubmit={(e) => {
            e.preventDefault();
            if (q.trim()) router.push(`/?q=${encodeURIComponent(q.trim())}`);
          }}
        >
          <label className="relative block">
            <span className="sr-only">Look up a prospect</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/50" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Email, LinkedIn URL, website or company name"
              className="h-10 w-full rounded-btn border border-white/15 bg-white/10 pl-9 pr-3 text-sm text-white placeholder:text-white/50 outline-none focus:border-tj-blue focus:ring-2 focus:ring-tj-blue/60"
            />
          </label>
        </form>
        <div className="ml-auto flex items-center gap-4">
          <Link href="/" className="rounded-btn p-2 text-white/70 hover:text-white md:hidden" aria-label="Look up a prospect">
            <Search className="h-4 w-4" />
          </Link>
          <PoweredByDrg className="hidden lg:inline-flex" />
          <button onClick={toggleTheme} className="rounded-btn p-2 text-white/70 hover:text-white" aria-label="Toggle dark theme">
            {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
          <div className="relative">
            <button
              onClick={() => setMenu((m) => !m)}
              className="flex h-9 w-9 items-center justify-center rounded-full bg-tj-blue text-xs font-semibold"
              aria-label="Account menu"
              aria-expanded={menu}
            >
              {initials}
            </button>
            {menu && (
              <div className="absolute right-0 mt-2 w-56 rounded-card border border-line bg-card p-1 text-sm text-ink shadow-card">
                <div className="truncate px-3 py-2 text-xs text-ink-muted">{user.email}</div>
                {user.role === "admin" && (
                  <Link href="/settings" onClick={() => setMenu(false)} className="flex items-center gap-2 rounded-btn px-3 py-2 hover:bg-bg">
                    <Settings className="h-4 w-4" /> Settings
                  </Link>
                )}
                <button onClick={signOut} className="flex w-full items-center gap-2 rounded-btn px-3 py-2 text-left hover:bg-bg">
                  <LogOut className="h-4 w-4" /> Sign out
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
