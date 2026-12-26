import { createHash, timingSafeEqual } from "node:crypto";

/** Whether the typed code matches the stored SHA-256 (hex) of the code all staff share. */
export function matchesFixedCode(typed: string, storedHash: string): boolean {
  const stored = Buffer.from(storedHash, "hex");
  const given = createHash("sha256").update(typed.trim()).digest();
  return stored.length === given.length && timingSafeEqual(stored, given);
}
