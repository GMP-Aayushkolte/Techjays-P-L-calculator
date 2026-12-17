import { isUuid, json, requireUser } from "@/lib/http";
import { saveResult } from "@/lib/services/results";
import { recordEvent } from "@/lib/services/analytics";
import { emailEnabled, escapeHtml, sendEmail } from "@/lib/services/email";

type Ctx = { params: Promise<{ id: string }> };
const EMAIL = /^[^\s@<>,;"]+@[^\s@<>,;"]+\.[a-z]{2,}$/i;
const HOURLY_LIMIT = 20; // so the form can't be used to send mail in bulk

// POST { to, sender? }: saves the calculator as it is now and emails the filled-in CXO summary link
// to a colleague from the Techjays sales-support address. Never sends an empty summary.
export async function POST(req: Request, { params }: Ctx) {
  const { id } = await params;
  if (!isUuid(id)) return json({ error: "Bad session id." }, 400);
  const body = (await req.json().catch(() => ({}))) as { to?: unknown; sender?: unknown };
  const to = String(body.to ?? "")
    .trim()
    .slice(0, 254);
  const sender = String(body.sender ?? "")
    .replace(/[\r\n]+/g, " ")
    .trim()
    .slice(0, 80);
  if (!EMAIL.test(to)) return json({ error: "Enter a valid email address." }, 400);
  if (!emailEnabled())
    return json(
      { error: "Email sending isn't set up yet. Copy the CXO summary link instead.", code: "email_off" },
      503,
    );

  const auth = await requireUser();
  if (auth.error) return auth.error;
  const { supabase } = auth;

  const since = new Date(Date.now() - 3_600_000).toISOString();
  const { count } = await supabase
    .from("usage_events")
    .select("id", { count: "exact", head: true })
    .eq("event", "cxo_emailed")
    .gte("created_at", since);
  if ((count ?? 0) >= HOURLY_LIMIT) return json({ error: "Too many emails this hour. Try again later." }, 429);

  const saved = await saveResult(supabase, id, true);
  if (!saved) return json({ error: "Session not found." }, 404);
  if ("error" in saved) return json({ error: saved.error }, 400);
  if (saved.totals.savedByAi <= 0)
    return json({ error: "Enter the staff numbers first: the CXO summary has nothing to show yet." }, 400);

  const origin = process.env.APP_URL?.replace(/\/$/, "") || new URL(req.url).origin;
  const link = `${origin}${saved.sharePath}`;
  const company = saved.session.company.name;
  const money = (v: number) =>
    v >= 1e6 ? `$${(v / 1e6).toFixed(1)}M` : v >= 1e3 ? `$${Math.round(v / 1e3)}k` : `$${Math.round(v)}`;
  const who = sender || "A Techjays colleague";
  const line = `${money(saved.totals.costToday)} a year on this work today; AI saves ${money(saved.totals.savedByAi)} of it.`;
  const disclaimer =
    "Disclaimer: These are estimates based on past projects. Final numbers will follow once the full scope is defined.";

  try {
    await sendEmail({
      to,
      subject: `AI reimagination case for ${company}`,
      text: `${who} shared the AI reimagination case for ${company}.\n\n${line}\n\nOpen the CXO summary: ${link}\n\n${disclaimer}`,
      html:
        `<div style="font-family:Arial,sans-serif;color:#121212;max-width:560px">` +
        `<p>${escapeHtml(who)} shared the AI reimagination case for <strong>${escapeHtml(company)}</strong>.</p>` +
        `<p style="font-size:18px;font-weight:bold;color:#191A42">${escapeHtml(line)}</p>` +
        `<p><a href="${escapeHtml(link)}" style="display:inline-block;background:#4048C8;color:#fff;padding:12px 20px;border-radius:10px;text-decoration:none;font-weight:bold">Open the CXO summary</a></p>` +
        `<p style="font-size:12px;color:#555">${disclaimer}</p></div>`,
    });
  } catch (e) {
    return json({ error: `The email could not be sent: ${(e as Error).message}` }, 502);
  }

  await recordEvent(supabase, {
    event: "cxo_emailed",
    sessionId: id,
    saved,
    recipient: to,
    sender: sender || null,
    origin,
  });
  return json({ sent: true, share_path: saved.sharePath });
}
