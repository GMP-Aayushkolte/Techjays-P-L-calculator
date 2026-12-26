import { notFound, redirect } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { requirePageUser } from "@/lib/app-user";

// Opens the latest calculator session for a company (used by the recent-lookups list).
export default async function CompanyPage({ params }: { params: Promise<{ id: string }> }) {
  await requirePageUser();
  const { id } = await params;
  const supabase = createAdminClient();
  const { data } = await supabase
    .from("calculator_sessions")
    .select("id")
    .eq("company_id", id)
    .order("updated_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!data) notFound();
  redirect(`/sessions/${data.id}`);
}
