export interface EmailSettings {
  key: string;
  from: string;
}

const clean = (v: unknown) => (typeof v === "string" ? v.trim() : "");

/**
 * The Resend key and sender to use: the email_settings row in Supabase when it holds a key, else the server's own
 * settings. `missing` names what is absent, in words that are safe to show.
 */
export function pickEmailSettings(
  row: { resend_key?: unknown; sender?: unknown } | null,
  env: Record<string, string | undefined>,
): EmailSettings | { missing: string } {
  const saved = clean(row?.resend_key);
  const key = saved || clean(env.RESEND_API_KEY);
  const from = clean(row?.sender) || clean(env.EMAIL_FROM);
  const missing = [!key && "the Resend key", !from && "the sender address"].filter(Boolean).join(" and ");
  if (missing) return { missing };
  // A mistyped key would only show up as a refused email later.
  if (!/^re_\w+$/.test(key)) return { missing: "a valid Resend key (it starts with re_)" };
  return { key, from };
}
