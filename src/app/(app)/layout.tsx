import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getAppUser } from "@/lib/app-user";
import { TopBar } from "@/components/top-bar";
import { PoweredByDrg } from "@/components/brand/logos";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const user = await getAppUser(supabase);
  if (!user) redirect("/login");

  return (
    <div className="flex min-h-screen flex-col">
      <TopBar user={user} />
      <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 md:px-6 md:py-8">{children}</main>
      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-5 text-xs text-ink-muted md:px-6">
          <span>TechJays ROI Calculator · Powered by Dollar Revenue Group</span>
          <PoweredByDrg tone="dark" />
        </div>
      </footer>
    </div>
  );
}
