/** Which part of signing in or sending an email failed, safe to show on screen: no addresses, keys or messages. */
export function failedPart(e: unknown): string {
  const { message = "", code, status, name = "" } = (e ?? {}) as Partial<Error & { code: string; status: number }>;
  const refused = message.match(/^Resend refused the email \(HTTP (\d{3})\)/);
  if (refused) return `email service, error ${refused[1]}`;
  if (message.startsWith("Missing on the server:")) return message;
  if (/^Auth/.test(name)) return `Supabase accounts, ${code ?? `error ${status ?? "unknown"}`}`;
  return name === "TimeoutError" ? "email service didn't answer" : "unknown";
}
