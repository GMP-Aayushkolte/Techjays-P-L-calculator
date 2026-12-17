import { requireUser, json } from "@/lib/http";
import { cleanDomain } from "@/lib/input-kind";

// POST { name, domain? }: start a calculator by hand when no source found the company.
// Uses create_prefilled_session, so any facts we already hold still prefill.
export async function POST(req: Request) {
  const auth = await requireUser();
  if (auth.error) return auth.error;
  const { supabase, user } = auth;
  const body = (await req.json().catch(() => ({}))) as { name?: string; domain?: string; lookup_id?: string };
  const name = String(body.name ?? "")
    .trim()
    .slice(0, 200);
  const domain = body.domain ? cleanDomain(String(body.domain)).slice(0, 253) : null;
  if (!name && !domain) return json({ error: "Enter the company name." }, 400);

  let companyId: string | null = null;
  if (domain) {
    const { data } = await supabase.from("companies").select("id").eq("domain", domain).maybeSingle();
    companyId = data?.id ?? null;
  }
  if (!companyId) {
    const { data, error } = await supabase
      .from("companies")
      .insert({ name: name || domain, domain })
      .select("id")
      .single();
    if (error) return json({ error: error.message }, 400);
    companyId = data.id;
  }

  const lookupId = body.lookup_id && /^[0-9a-f-]{36}$/i.test(body.lookup_id) ? body.lookup_id : null;
  const { data: sessionId, error } = await supabase.rpc("create_prefilled_session", {
    p_company: companyId,
    p_lookup: lookupId,
    p_user: user.id,
    p_name: "Manual entry",
  });
  if (error) return json({ error: error.message }, 400);
  return json({ session_id: sessionId });
}
