import { json, readBody } from "@/lib/http";
import { readCount } from "@/lib/people-count";
import { domainFor, saveCount } from "@/lib/services/people-count";
import { createAdminClient } from "@/lib/supabase/admin";

// For the people-count workflow in n8n only. Every call carries the pass this app gave it for one company.
export const maxDuration = 60;

// GET ?pass= : the website to count.
export async function GET(req: Request) {
  const domain = await domainFor(createAdminClient(), new URL(req.url).searchParams.get("pass"));
  return domain ? json({ domain }) : json({ error: "Not allowed." }, 403);
}

// POST { pass, people, total, departments }: the finished count.
export async function POST(req: Request) {
  const body = await readBody<{ pass: string }>(req);
  const db = createAdminClient();
  if (!(await domainFor(db, body.pass))) return json({ error: "Not allowed." }, 403);
  const result = readCount(body);
  if (!result) return json({ error: "No people in this count." }, 400);
  try {
    return json({ status: await saveCount(db, body.pass, result) });
  } catch (e) {
    console.error("Could not save the people count:", (e as Error).message);
    return json({ error: (e as Error).message }, 500);
  }
}
