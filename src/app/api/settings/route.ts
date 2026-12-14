import { requireUser, json } from "@/lib/http";

// PATCH { key, value }: admins only. RLS lets any signed-in user write, so the role check lives here
// (and in supabase/optional-admin-settings-policy.sql if you want the database to enforce it too).
export async function PATCH(req: Request) {
  const auth = await requireUser();
  if (auth.error) return auth.error;
  if (auth.user.role !== "admin") return json({ error: "Only admins can change settings." }, 403);
  const body = (await req.json().catch(() => ({}))) as { key?: string; value?: unknown };
  const value = Number(body.value);
  if (!body.key || !Number.isFinite(value)) return json({ error: "Send a key and a numeric value." }, 400);
  const { data, error } = await auth.supabase
    .from("calculator_settings")
    .update({ value, updated_at: new Date().toISOString() })
    .eq("key", body.key)
    .select("key, value, unit, source_note, is_assumption, updated_at")
    .single();
  if (error) return json({ error: error.message }, 400);
  return json(data);
}
