import { createAdminClient } from "@/lib/supabase/admin";
import { TopBar, type LastLookup } from "@/components/layout/top-bar";
import { Ambient } from "@/components/motion/ambient";
import { BrandIntro } from "@/components/motion/brand-intro";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const supabase = createAdminClient();
  const { data: last } = await supabase
    .from("lookups")
    .select("status, created_at")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  return (
    <div className="relative isolate flex min-h-screen flex-col">
      <BrandIntro />
      <Ambient />
      <TopBar last={(last as LastLookup | null) ?? null} />
      <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 md:px-8 md:py-8">{children}</main>
      <footer className="border-t border-line/70">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-5 text-xs text-ink-muted md:px-8">
          <span>Techjays ValueSight · Prospect lookup &amp; ROI calculator</span>
          <p className="max-w-2xl font-semibold text-ink-muted md:text-right">
            Disclaimer: These are estimates based on past projects. Final numbers will follow once the full scope is
            defined.
          </p>
        </div>
      </footer>
    </div>
  );
}
