import "server-only";
import { pickEmailSettings } from "@/lib/email-settings";
import type { DemoEmail } from "@/lib/share-text";
import { createAdminClient } from "@/lib/supabase/admin";
import { isMissingTable } from "@/lib/supabase/rows";

interface Email {
  to: string;
  subject: string;
  text: string;
  html: string;
  replyTo?: string;
}

/** The key and sender in use, or what is missing. Read each time, so a change in Supabase needs no rebuild. */
export async function emailSettings() {
  const { data, error } = await createAdminClient().from("email_settings").select("resend_key, sender").maybeSingle();
  // No table: supabase/email-settings.sql was never run, so only the server's own settings count.
  if (error && !isMissingTable(error)) throw new Error(`Could not read the email settings: ${error.message}`);
  return pickEmailSettings(data, process.env);
}

/** Sends one email from the organisation's address through Resend. Throws when it wasn't accepted. */
export async function sendEmail({ to, subject, text, html, replyTo }: Email): Promise<void> {
  const settings = await emailSettings();
  if ("missing" in settings) throw new Error(`Missing on the server: ${settings.missing}.`);
  const { key, from } = settings;
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
    body: JSON.stringify({ from, to: [to], subject, text, html, ...(replyTo && { reply_to: replyTo }) }),
    signal: AbortSignal.timeout(10_000),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Resend refused the email (HTTP ${res.status}): ${(await res.text()).slice(0, 300)}`);
}

/**
 * Sends an email that carries a link. On test sites whose email settings are missing it is returned instead, to be
 * shown on screen marked as not sent. Never on the live site, where missing settings are an error.
 */
export async function sendOrDemo(email: Email, url: string): Promise<DemoEmail | null> {
  if (process.env.LIVE_SITE !== "yes" && "missing" in (await emailSettings())) {
    const { to, subject, text, replyTo } = email;
    return { from: replyTo ?? "Techjays", to, subject, text, url };
  }
  await sendEmail(email);
  return null;
}
