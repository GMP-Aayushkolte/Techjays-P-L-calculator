import { isUuid, json, requireUser } from "@/lib/http";
import { CLIENT_EVENTS, recordEvent, type UsageEvent } from "@/lib/services/analytics";

// POST { event, session_id? | result_id?, ms?, label? } from the browser (navigator.sendBeacon).
// Always answers 204: tracking never shows an error to the person using the tool.
export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const event = body?.event as UsageEvent | undefined;
  if (!body || !event || !(CLIENT_EVENTS as readonly string[]).includes(event))
    return new Response(null, { status: 204 });
  const sessionId = isUuid(body.session_id) ? body.session_id : null;
  const resultId = isUuid(body.result_id) ? body.result_id : null;
  if (!sessionId && !resultId) return new Response(null, { status: 204 });
  const ms = Number(body.ms);

  const auth = await requireUser();
  if (auth.error) return new Response(null, { status: 204 });
  await recordEvent(auth.supabase, {
    event,
    sessionId,
    resultId,
    ms: Number.isFinite(ms) && ms > 0 && ms < 86_400_000 ? Math.round(ms) : null,
    label: typeof body.label === "string" ? body.label.slice(0, 60) : null,
    origin: new URL(req.url).origin,
  });
  return new Response(null, { status: 204 });
}

export const GET = () => json({ error: "POST only." }, 405);
