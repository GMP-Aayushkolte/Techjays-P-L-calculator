import { json, openSession, type SessionContext } from "@/lib/http";
import { startCount } from "@/lib/services/people-count";

// POST: count the people of a calculator that has only the quick department totals.
export async function POST(_req: Request, ctx: SessionContext) {
  const server = await openSession(ctx);
  if (server.error) return server.error;
  const problem = await startCount(server.supabase, server.id);
  return problem ? json({ error: problem }, 502) : json({ ok: true });
}
