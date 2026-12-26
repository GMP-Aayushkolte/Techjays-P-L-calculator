import { createAdminClient } from "@/lib/supabase/admin";
import { requirePageUser } from "@/lib/app-user";
import { TopBar, type LastLookup } from "@/components/layout/top-bar";
import { Ambient } from "@/components/motion/ambient";
import { BrandIntro } from "@/components/motion/brand-intro";
import { DisclaimerBand } from "@/components/layout/disclaimer-band";
import Link from "next/link";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requirePageUser();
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
      <TopBar last={(last as LastLookup | null) ?? null} email={user.email} />
      <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 md:px-8 md:py-8">{children}</main>
      <footer className="border-t border-line/70">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-4 text-xs text-ink-muted md:px-8">
          <span>Techjays ValueSight · Prospect lookup &amp; ROI calculator</span>
          <Link href="/privacy" className="underline-offset-2 hover:underline">
            Privacy notice
          </Link>
        </div>
        <DisclaimerBand />
      </footer>
    </div>
  );
}
