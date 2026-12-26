/** An email that would have gone out, shown on screen by test sites without email settings. */
export interface DemoEmail {
  from: string;
  to: string;
  subject: string;
  text: string;
  /** The link in the text, shown as "Open the link". */
  url: string;
}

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
    html: layout(
      `<p><strong>${escape(sender)}</strong> shared the AI business case for <strong>${escape(company)}</strong> with you.</p>
<p>It shows what repetitive work costs today, and what AI could save.</p>`,
      "Open the CXO summary",
      url,
      `Prepared by Techjays. ${why}`,
    ),
  };
}

/** The email a prospect gets with their private link. `from` is the AE's name, when we know it. */
export function prospectEmail({ from, company, url }: { from: string | null; company: string; url: string }) {
  const who = from ? `${from} at Techjays` : "Techjays";
  const what =
    "It shows what repetitive work costs you today, and what AI could save. You can change the numbers to match your company, and the summary updates with them.";
  const end = "This link is private to you. Reply to this email with any questions.";
  return {
    subject: `Your AI business case for ${company}`,
    text: `Hello,\n\n${who} prepared an AI business case for ${company}.\n\n${what}\n\n${url}\n\n${end}`,
    html: layout(
      `<p>Hello,</p>
<p>${escape(who)} prepared an AI business case for <strong>${escape(company)}</strong>.</p>
<p>${what}</p>`,
      "Open your business case",
      url,
      end,
    ),
  };
}

/** `body` is HTML that is already escaped; the rest is plain text. */
const layout = (
  body: string,
  button: string,
  url: string,
  footer: string,
) => `<div style="font-family:Arial,sans-serif;color:#121212;max-width:480px;font-size:16px;line-height:1.5">
${body}
<p style="margin:24px 0"><a href="${escape(url)}" style="background:#4048C8;color:#ffffff;text-decoration:none;font-weight:bold;padding:12px 22px;border-radius:8px;display:inline-block">${button}</a></p>
<p style="color:#666;font-size:13px">${escape(footer)}</p></div>`;
