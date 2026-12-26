import { isUuid, json, readBody, requireSession, siteUrl, type SessionContext } from "@/lib/http";
import { createLink, emailLink, listLinks, setLinkActive } from "@/lib/services/prospect-links";

const reply = (result: object) => json(result, "error" in result ? 400 : 200);

// GET: this calculator's prospect links, newest first.
export async function GET(_req: Request, ctx: SessionContext) {
  const auth = await requireSession(ctx);
  if (auth.error) return auth.error;
  return reply(await listLinks(auth.supabase, auth.id));
}

// POST { recipient?, send? }: save the numbers as they are now and make a link to them. With send, email it to them.
export async function POST(req: Request, ctx: SessionContext) {
  const auth = await requireSession(ctx);
  if (auth.error) return auth.error;
  const { supabase, id, user } = auth;
  const body = await readBody<{ recipient: unknown; send: unknown }>(req);
  if (body.send === true) return reply(await emailLink(supabase, id, user, body.recipient, siteUrl(req)));
  const recipient = typeof body.recipient === "string" ? body.recipient.trim().slice(0, 120) || null : null;
  return reply(await createLink(supabase, id, user.id, recipient));
}

// PATCH { link_id, active }: switch a link off or on again.
export async function PATCH(req: Request, ctx: SessionContext) {
  const auth = await requireSession(ctx);
  if (auth.error) return auth.error;
  const body = await readBody<{ link_id: unknown; active: unknown }>(req);
  if (!isUuid(body.link_id) || typeof body.active !== "boolean") return json({ error: "Bad request." }, 400);
  return reply(await setLinkActive(auth.supabase, auth.id, body.link_id, body.active));
}
