import { json } from "@/lib/http";
import { makeShare } from "@/lib/services/prospect-shares";
import { createAdminClient } from "@/lib/supabase/admin";

// POST { kind: "email" | "link", sender, to }: shares the CXO summary behind this token. No sign-in: the token of a
// prospect link or of a shared summary is the key, and sending is capped in makeShare.
export async function POST(req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const text = await req.text();
  if (text.length > 2_000) return json({ error: "Too much data." }, 413);
  let body: Record<string, unknown>;
  try {
    body = JSON.parse(text) ?? {};
  } catch {
    return json({ error: "Bad request." }, 400);
  }
  try {
    // SITE_URL is fixed at build time: emails must never point at an address taken from the request.
    const made = await makeShare(createAdminClient(), token, body, process.env.SITE_URL || new URL(req.url).origin);
    return "error" in made ? json({ error: made.error }, made.status) : json(made);
  } catch (e) {
    console.error((e as Error).message);
    return json({ error: "Sharing isn't working right now. Try again later." }, 500);
  }
}
