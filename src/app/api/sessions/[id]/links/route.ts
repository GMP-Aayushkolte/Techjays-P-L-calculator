import { isUuid, json, requireUser } from "@/lib/http";
import { createLink, emailLink, listLinks, setLinkActive } from "@/lib/services/prospect-links";

type Ctx = { params: Promise<{ id: string }> };

// GET: this calculator's prospect links, newest first.
export async function GET(_req: Request, { params }: Ctx) {
  const { id } = await params;
  if (!isUuid(id)) return json({ error: "Bad session id." }, 400);
  const auth = await requireUser();
  if (auth.error) return auth.error;
  const res = await listLinks(auth.supabase, id);
  return json(res, "error" in res ? 400 : 200);
}

// POST { recipient?, send? }: save the numbers as they are now and make a link to them. With send, email it to them.
export async function POST(req: Request, { params }: Ctx) {
  const { id } = await params;
  if (!isUuid(id)) return json({ error: "Bad session id." }, 400);
  const auth = await requireUser();
  if (auth.error) return auth.error;
  const body = (await req.json().catch(() => ({}))) as { recipient?: unknown; send?: unknown };
  if (body.send === true) {
    // SITE_URL is fixed at build time: emails must never point at an address taken from the request.
    const site = process.env.SITE_URL || new URL(req.url).origin;
    const res = await emailLink(auth.supabase, id, auth.user, body.recipient, site);
    return json(res, "error" in res ? 400 : 200);
  }
  const recipient = typeof body.recipient === "string" ? body.recipient.trim().slice(0, 120) || null : null;
  const res = await createLink(auth.supabase, id, auth.user.id, recipient);
  return json(res, "error" in res ? 400 : 200);
}

// PATCH { link_id, active }: switch a link off or on again.
export async function PATCH(req: Request, { params }: Ctx) {
  const { id } = await params;
  if (!isUuid(id)) return json({ error: "Bad session id." }, 400);
  const auth = await requireUser();
  if (auth.error) return auth.error;
  const body = (await req.json().catch(() => ({}))) as { link_id?: unknown; active?: unknown };
  if (!isUuid(body.link_id) || typeof body.active !== "boolean") return json({ error: "Bad request." }, 400);
  const res = await setLinkActive(auth.supabase, id, body.link_id, body.active);
  return json(res, "error" in res ? 400 : 200);
}
