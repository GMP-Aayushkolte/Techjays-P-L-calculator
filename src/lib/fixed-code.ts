import { createHash, timingSafeEqual } from "node:crypto";

/** Whether the typed code matches the stored SHA-256 (hex) of the code all staff share. */
export function matchesFixedCode(typed: string, storedHash: string): boolean {
  const stored = Buffer.from(storedHash, "hex");
  const given = createHash("sha256").update(typed.trim()).digest();
  return stored.length === given.length && timingSafeEqual(stored, given);
}

/** Which part of signing in failed, safe to show on the sign-in page: no addresses, keys or messages. */
export function failedPart(e: unknown): string {
  const { message = "", code, status, name = "" } = (e ?? {}) as Partial<Error & { code: string; status: number }>;
  const refused = message.match(/^Resend refused the email \(HTTP (\d{3})\)/);
  if (refused) return `email service, error ${refused[1]}`;
  if (message.startsWith("Missing on the server:")) return message;
  if (/^Auth/.test(name)) return `Supabase accounts, ${code ?? `error ${status ?? "unknown"}`}`;
  return name === "TimeoutError" ? "email service didn't answer" : "unknown";
}
