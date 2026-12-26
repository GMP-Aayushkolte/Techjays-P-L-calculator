/** A person's name as typed, or null. No web addresses: the name goes into an email sent from our own domain. */
export function cleanName(v: unknown): string | null {
  if (typeof v !== "string") return null;
  const name = v.trim().replace(/ +/g, " ");
  return /^[\p{L}\p{M}][\p{L}\p{M} .,'’&()-]{0,59}$/u.test(name) && !/\.\p{L}{2,}/u.test(name) ? name : null;
}

export function cleanEmail(v: unknown): string | null {
  const email = typeof v === "string" ? v.trim().toLowerCase() : "";
  return email.length <= 200 && /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/.test(email)
    ? email
    : null;
}

const escape = (v: string) => v.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** The email a prospect's colleague gets. Fixed wording: senders can't add a message of their own. */
export function shareEmail({ sender, company, url }: { sender: string; company: string; url: string }) {
  const why = `You got this email because ${sender} entered your address on a Techjays business case.`;
  return {
    subject: `${sender} shared the AI business case for ${company} with you`,
    text: `${sender} shared the AI business case for ${company} with you.\n\nIt shows what repetitive work costs today, and what AI could save:\n${url}\n\nPrepared by Techjays. ${why}`,
    html: `<div style="font-family:Arial,sans-serif;color:#121212;max-width:480px;font-size:16px;line-height:1.5">
<p><strong>${escape(sender)}</strong> shared the AI business case for <strong>${escape(company)}</strong> with you.</p>
<p>It shows what repetitive work costs today, and what AI could save.</p>
<p style="margin:24px 0"><a href="${escape(url)}" style="background:#4048C8;color:#ffffff;text-decoration:none;font-weight:bold;padding:12px 22px;border-radius:8px;display:inline-block">Open the CXO summary</a></p>
<p style="color:#666;font-size:13px">Prepared by Techjays. ${escape(why)}</p></div>`,
  };
}
