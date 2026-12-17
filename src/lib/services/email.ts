import "server-only";

/**
 * Sends email through Resend (RESEND_API_KEY, server-side only) from the sales-support address
 * (SHARE_FROM_EMAIL, e.g. "Techjays Sales Support <sales-support@techjays.com>", on a domain verified in Resend).
 */
export const emailEnabled = () => !!process.env.RESEND_API_KEY && !!process.env.SHARE_FROM_EMAIL;

export async function sendEmail(m: { to: string; subject: string; html: string; text: string }): Promise<void> {
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { authorization: `Bearer ${process.env.RESEND_API_KEY}`, "content-type": "application/json" },
    body: JSON.stringify({
      from: process.env.SHARE_FROM_EMAIL,
      to: [m.to],
      subject: m.subject,
      html: m.html,
      text: m.text,
    }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`Email service answered ${res.status}: ${(await res.text()).slice(0, 200)}`);
}

export const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
