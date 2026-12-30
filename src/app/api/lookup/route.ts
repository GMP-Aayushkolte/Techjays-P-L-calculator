import type { SupabaseClient } from "@supabase/supabase-js";
import { json, readBody, openServer } from "@/lib/http";
import { detectInput, unqualifiedReason } from "@/lib/input-kind";
import { overHourlyLimit, refreshAllowed } from "@/lib/lookup-guard";
import { startCount } from "@/lib/services/people-count";
import { latestSessionId } from "@/lib/session-data";

// Forwards a prospect lookup to the n8n workflow and passes back its JSON.
// The n8n URL and webhook secret stay on the server.
export const maxDuration = 120; // Apollo + MoltSets calls run inside n8n before it answers

type LookupBody = { input: string; choose_domain: string; force_refresh: boolean };

export async function POST(req: Request) {
  const server = await openServer();
  if (server.error) return server.error;
  const { supabase, user } = server;

  const body = await readBody<LookupBody>(req);
  const input = String(body.input ?? "")
    .trim()
    .slice(0, 500);
  const chooseDomain = body.choose_domain ? String(body.choose_domain).trim().slice(0, 253) : undefined;
  if (!input && !chooseDomain)
    return json({ status: "error", message: "Enter a work email, a LinkedIn URL or the company website." }, 400);

  const detected = detectInput(chooseDomain ?? input);
  const unqualified = chooseDomain ? null : unqualifiedReason(detected);
  if (unqualified) return json({ status: "error", message: unqualified }, 400);

  /** An error the AE can work around: a calculator we already have for this company is offered with it. */
  const failed = async (kind: "rate_limited" | "unreachable" | "workflow_error", message: string, status = 502) =>
    json({ status: "error", kind, message, cached: await cachedSession(supabase, detected.domain) }, status);

  if (await overHourlyLimit(supabase))
    return failed(
      "rate_limited",
      "The hourly lookup limit is reached. Cached companies still open; try a new lookup in a few minutes.",
      429,
    );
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
    return failed("unreachable", "The enrichment service did not answer. Try again in a minute.");
  }

  // n8n answers 200 (done / needs_choice), 404 (not_found) or 400 (error) with a JSON body.
  const data = parseJson(text);
  // A company without a full staff count gets one from our own workflow, whatever happens in the lookup's own count.
  if (typeof data?.session_id === "string") await startCount(supabase, data.session_id).catch(() => null);
  if (typeof data?.status === "string") return json(data, res.ok || res.status === 404 ? 200 : res.status);

  // Anything else is a workflow failure.
  // n8n answers 401/403 when the webhook's Header Auth credential does not match N8N_WEBHOOK_SECRET.
  if (res.status === 401 || res.status === 403)
    return failed(
      "workflow_error",
      "n8n refused the request: the secret on the Lookup Request webhook doesn't match N8N_WEBHOOK_SECRET in Netlify. Reselect the lookup credential on that node, save, and make sure the workflow is active.",
    );
  // Spot provider limits so the AE knows why.
  if (res.status === 429 || res.status === 402 || /rate.?limit|too many requests|credit|quota|429/i.test(text))
    return failed(
      "rate_limited",
      "The company data limit or credits ran out. Cached data still works; try a fresh lookup later.",
    );
  const detail = typeof data?.message === "string" ? `: ${data.message.slice(0, 200)}` : "";
  return failed("workflow_error", `Enrichment failed (HTTP ${res.status}${detail}). Cached data still works.`);
}

/** n8n's error pages are not JSON. */
function parseJson(text: string): Record<string, unknown> | null {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

/** Latest calculator for a company we already know, so the AE can carry on with cached data. */
async function cachedSession(db: SupabaseClient, domain: string | null) {
  if (!domain) return null;
  const { data: company } = await db.from("companies").select("id, name").eq("domain", domain).maybeSingle();
  const session = company && (await latestSessionId(db, company.id));
  return session ? { session_id: session, company_name: company.name } : null;
}
