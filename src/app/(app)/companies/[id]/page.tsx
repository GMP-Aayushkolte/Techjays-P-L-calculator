import { notFound, redirect } from "next/navigation";
import { requirePageUser } from "@/lib/app-user";
import { isUuid } from "@/lib/http";
import { latestSessionId } from "@/lib/session-data";
import { createAdminClient } from "@/lib/supabase/admin";

// Opens the latest calculator for a company (used by the recent-lookups list).
export default async function CompanyPage({ params }: { params: Promise<{ id: string }> }) {
  await requirePageUser();
  const { id } = await params;
  const session = isUuid(id) ? await latestSessionId(createAdminClient(), id) : null;
  if (!session) notFound();
  redirect(`/sessions/${session}`);
}
