import { createAdminClient } from "@/lib/supabase/admin";
import { TopBar, type LastLookup } from "@/components/top-bar";
import { PoweredByDrg } from "@/components/brand/logos";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const supabase = createAdminClient();
  const { data: last } = await supabase.from("lookups").select("status, created_at").order("created_at", { ascending: false }).limit(1).maybeSingle();

  return (
    <div className="flex min-h-screen flex-col">
      <TopBar last={(last as LastLookup | null) ?? null} />
      <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 md:px-8 md:py-8">{children}</main>
      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-5 text-xs text-ink-muted md:px-8">
          <span>TechJays Prospect Lookup &amp; ROI Calculator · Powered by Dollar Revenue Group</span>
          <PoweredByDrg tone="dark" />
        </div>
      </footer>
    </div>
  );
}
