import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/admin";
import { isMissingTable } from "@/lib/supabase/rows";
import { sendEmail } from "./email";

const RESEND_AFTER_MS = 60_000;
/** Codes sent per hour to everyone together: stops an outsider using the form to flood staff or use up the email quota. */
const HOURLY_LIMIT = 30;

type SendResult = "sent" | "wait" | "busy";

/**
 * Makes a one-time Supabase code, and the account on first use. Public sign-ups stay off in Supabase: with them on,
 * anyone could create an account through Supabase directly, whatever this app checks. The caller must already have
 * checked the address with isStaffEmail.
 */
async function makeCode(admin: SupabaseClient["auth"]["admin"], email: string, known: boolean): Promise<string> {
  if (!known) {
    // Confirmed here because the app has its own check: the emailed code, or the fixed one.
    const { error } = await admin.createUser({ email, email_confirm: true });
    if (error && error.code !== "email_exists") throw error;
  }
  const { data, error } = await admin.generateLink({ type: "magiclink", email });
  if (error) throw error;
  return data.properties.email_otp;
}

/** SHA-256 of the code all staff share, or null when none is set: one-time codes are then emailed. */
export async function fixedCodeHash(): Promise<string | null> {
  const { data, error } = await createAdminClient().from("staff_sign_in_code").select("code_hash").maybeSingle();
  // No table: supabase/fixed-sign-in-code.sql was never run.
  if (isMissingTable(error)) return null;
  if (error) throw new Error(`Could not read the sign-in code: ${error.message}`);
  return data?.code_hash ?? null;
}

/** A one-time code for someone who typed the right fixed code. Used up straight away on the server, never shown. */
export const codeForFixedSignIn = (email: string) => makeCode(createAdminClient().auth.admin, email, false);

/** Emails a one-time sign-in code. The caller must already have checked the address with isStaffEmail. */
export async function sendLoginCode(email: string): Promise<SendResult> {
  const admin = createAdminClient().auth.admin;

  // Supabase stamps recovery_sent_at each time a code is made, which is all the limits need.
  const { data: list, error: listError } = await admin.listUsers({ page: 1, perPage: 1000 });
  if (listError) throw listError;
  const age = (at?: string) => (at ? Date.now() - new Date(at).getTime() : Infinity);
  const known = list.users.find((u) => u.email?.toLowerCase() === email);
  if (known && age(known.recovery_sent_at) < RESEND_AFTER_MS) return "wait";
  if (list.users.filter((u) => age(u.recovery_sent_at) < 3_600_000).length >= HOURLY_LIMIT) return "busy";

  const code = await makeCode(admin, email, !!known);

  await sendEmail({
    to: email,
    subject: "Your ValueSight sign-in code",
    text: `Your ValueSight sign-in code is ${code}\n\nEnter it on the sign-in page. It works once and expires soon.\nIf you didn't ask for it, ignore this email and don't share the code.`,
    html: `<div style="font-family:Arial,sans-serif;color:#121212;max-width:440px">
<p>Your ValueSight sign-in code is</p>
<p style="font-size:30px;font-weight:bold;letter-spacing:6px;color:#191A42;margin:16px 0">${code}</p>
<p>Enter it on the sign-in page. It works once and expires soon.</p>
<p style="color:#666;font-size:13px">If you didn't ask for it, ignore this email and don't share the code.</p></div>`,
  });
  return "sent";
}
