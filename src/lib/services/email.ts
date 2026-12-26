import "server-only";

export interface Email {
  to: string;
  subject: string;
  text: string;
  html: string;
  replyTo?: string;
}

/** Names of the email settings this server can't see. */
export const missingEmailSettings = () => ["RESEND_API_KEY", "EMAIL_FROM"].filter((name) => !process.env[name]?.trim());

/**
 * True on test sites whose email settings are missing: the email is shown on screen, marked as not sent, instead.
 * Never on the live site, where missing settings are an error.
 */
export const emailIsDemo = () => process.env.LIVE_SITE !== "yes" && missingEmailSettings().length > 0;

/** Sends one email from the organisation's address (EMAIL_FROM) through Resend. Throws when it wasn't accepted. */
export async function sendEmail({ to, subject, text, html, replyTo }: Email): Promise<void> {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!key || !from) throw new Error("Missing on the server: RESEND_API_KEY or EMAIL_FROM.");
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
    body: JSON.stringify({ from, to: [to], subject, text, html, ...(replyTo && { reply_to: replyTo }) }),
    signal: AbortSignal.timeout(10_000),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Resend refused the email (HTTP ${res.status}): ${(await res.text()).slice(0, 300)}`);
}
