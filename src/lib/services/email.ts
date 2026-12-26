import "server-only";
import { pickEmailSettings } from "@/lib/email-settings";
import { createAdminClient } from "@/lib/supabase/admin";

export interface Email {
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
  if (error && !["42P01", "PGRST205"].includes(error.code))
    throw new Error(`Could not read the email settings: ${error.message}`);
  return pickEmailSettings(data, process.env);
}

/**
 * True on test sites whose email settings are missing: the email is shown on screen, marked as not sent, instead.
 * Never on the live site, where missing settings are an error.
 */
export const emailIsDemo = async () => process.env.LIVE_SITE !== "yes" && "missing" in (await emailSettings());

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
