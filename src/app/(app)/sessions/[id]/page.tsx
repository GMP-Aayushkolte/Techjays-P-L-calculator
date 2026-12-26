import { notFound } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { fillFromSources, loadSession } from "@/lib/session-data";
import { requirePageUser } from "@/lib/app-user";
import { Dashboard } from "@/components/dashboard/dashboard";

export const dynamic = "force-dynamic";

export default async function SessionPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ pending?: string }>;
}) {
  const user = await requirePageUser();
  const { id } = await params;
  const { pending } = await searchParams;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const supabase = createAdminClient();
  // Values found by Apollo, Clay or MoltSets go straight into empty fields.
  await fillFromSources(supabase, id, user.id).catch(() => false);
  const data = await loadSession(supabase, id);
  if (!data) notFound();
  return <Dashboard key={data.session.id} initial={data} pending={(pending ?? "").split(",").filter(Boolean)} />;
}
