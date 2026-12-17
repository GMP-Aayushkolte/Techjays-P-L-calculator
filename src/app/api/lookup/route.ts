import { requireUser, json } from "@/lib/http";
import { detectInput, unqualifiedReason } from "@/lib/input-kind";
import { overHourlyLimit, refreshAllowed } from "@/lib/lookup-guard";

// Forwards a prospect lookup to the n8n workflow and passes back its JSON.
// The n8n URL and webhook secret stay on the server.
export const maxDuration = 120; // Apollo + MoltSets calls run inside n8n before it answers

export async function POST(req: Request) {
  const auth = await requireUser();
  if (auth.error) return auth.error;
  const { supabase, user } = auth;

  const body = (await req.json().catch(() => ({}))) as {
    input?: string;
    choose_domain?: string;
    force_refresh?: boolean;
  };
  const input = String(body.input ?? "")
    .trim()
    .slice(0, 500);
  const chooseDomain = body.choose_domain ? String(body.choose_domain).trim().slice(0, 253) : undefined;
  if (!input && !chooseDomain)
    return json({ status: "error", message: "Enter a work email, a LinkedIn URL or the company website." }, 400);

  const detected = detectInput(chooseDomain ?? input);
  const unqualified = chooseDomain ? null : unqualifiedReason(detected);
  if (unqualified) return json({ status: "error", message: unqualified }, 400);

  if (await overHourlyLimit(supabase)) {
    return json(
      {
        status: "error",
        kind: "rate_limited",
        message: "The hourly lookup limit is reached. Cached companies still open; try a new lookup in a few minutes.",
        cached: await cachedSession(supabase, detected.domain),
      },
      429,
    );
  }
  const forceRefresh = !!body.force_refresh && (await refreshAllowed(supabase, chooseDomain ?? detected.domain));

  const base = process.env.N8N_URL;
  if (!base) return json({ status: "error", message: "N8N_URL is not set on the server." }, 500);

  const headers: Record<string, string> = { "content-type": "application/json" };
  if (process.env.N8N_WEBHOOK_SECRET)
    headers[process.env.N8N_WEBHOOK_SECRET_HEADER || "x-techjays-secret"] = process.env.N8N_WEBHOOK_SECRET;

  let res: Response;
  let text: string;
  try {
    res = await fetch(`${base.replace(/\/$/, "")}/webhook/techjays-lookup`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        input: input || chooseDomain,
        user_id: user.id,
        choose_domain: chooseDomain,
        force_refresh: forceRefresh,
      }),
      signal: AbortSignal.timeout(110_000),
      cache: "no-store",
    });
    text = await res.text();
  } catch {
    return json(
      {
        status: "error",
        kind: "unreachable",
        message: "The enrichment service did not answer. Try again in a minute.",
        cached: await cachedSession(supabase, detected.domain),
      },
      502,
    );
  }

  let data: Record<string, unknown> | null = null;
  try {
    data = JSON.parse(text);
  } catch {
    /* n8n error pages are not JSON */
  }

  // n8n answers 200 (done / needs_choice), 404 (not_found) or 400 (error) with a JSON body.
  if (data && typeof data.status === "string") {
    return json({ ...data, detected_kind: detected.kind }, res.ok || res.status === 404 ? 200 : res.status);
  }

  // Anything else is a workflow failure. Spot provider limits so the AE knows why.
  const lower = text.toLowerCase();
  // n8n answers 401/403 when the webhook's Header Auth credential does not match N8N_WEBHOOK_SECRET.
  if (res.status === 401 || res.status === 403) {
    return json(
      {
        status: "error",
        kind: "workflow_error",
        message:
          "n8n refused the request: the secret on the Lookup Request webhook doesn't match N8N_WEBHOOK_SECRET in Netlify. Reselect the lookup credential on that node, save, and make sure the workflow is active.",
        cached: await cachedSession(supabase, detected.domain),
      },
      502,
    );
  }
  const limited =
    res.status === 429 || res.status === 402 || /rate.?limit|too many requests|credit|quota|429/.test(lower);
  return json(
    {
      status: "error",
      kind: limited ? "rate_limited" : "workflow_error",
      message: limited
        ? "The company data limit or credits ran out. Cached data still works; try a fresh lookup later."
        : `Enrichment failed (HTTP ${res.status}${typeof data?.message === "string" ? `: ${String(data.message).slice(0, 200)}` : ""}). Cached data still works.`,
      cached: await cachedSession(supabase, detected.domain),
    },
    502,
  );
}

/** Latest calculator session for a domain we already know, so the AE can carry on with cached data. */
async function cachedSession(supabase: Awaited<ReturnType<typeof requireUser>>["supabase"], domain: string | null) {
  if (!supabase || !domain) return null;
  const { data: company } = await supabase.from("companies").select("id, name").eq("domain", domain).maybeSingle();
  if (!company) return null;
  const { data: s } = await supabase
    .from("calculator_sessions")
    .select("id")
    .eq("company_id", company.id)
    .order("updated_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  return s ? { session_id: s.id, company_name: company.name } : null;
}
