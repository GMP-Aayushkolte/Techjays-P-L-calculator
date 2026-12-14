import { redirect } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { getAppUser } from "@/lib/app-user";
import { SettingsTable } from "@/components/settings-table";
import type { SettingRow } from "@/lib/session-data";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const supabase = createAdminClient();
  const user = await getAppUser(supabase);
  if (user?.role !== "admin") redirect("/");
  const { data } = await supabase.from("calculator_settings").select("key, value, unit, source_note, is_assumption, updated_at").order("is_assumption").order("key");
  const rows = (data ?? []).map((r) => ({ ...r, value: Number(r.value) })) as SettingRow[];
  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <div>
        <p className="section-label">Admin</p>
        <h1 className="mt-1 font-heading text-3xl font-bold text-ink">Calculator settings</h1>
        <p className="mt-1 text-sm text-ink-muted">
          Constants used by every calculator. Rows tagged as assumptions are shown to AEs as assumptions wherever they affect a result.
        </p>
      </div>
      <SettingsTable initial={rows} />
    </div>
  );
}
