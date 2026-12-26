import { json } from "@/lib/http";
import { cleanEdits } from "@/lib/prospect-case";
import { saveEdits } from "@/lib/services/prospect-links";
import { createAdminClient } from "@/lib/supabase/admin";

// PUT { inputs, settings }: a prospect's changes, saved on their own link. No sign-in: the token is the key,
// and all it can reach is this one link's changes.
export async function PUT(req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const text = await req.text();
  if (text.length > 10_000) return json({ error: "Too much data." }, 413);
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return json({ error: "Bad request." }, 400);
  }
  try {
    const saved = await saveEdits(createAdminClient(), token, cleanEdits(body));
    return saved ? json({ ok: true }) : json({ error: "This link isn't active." }, 404);
  } catch (e) {
    console.error((e as Error).message);
    return json({ error: "Could not save." }, 500);
  }
}
