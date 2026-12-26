import { createHash, timingSafeEqual } from "node:crypto";

/** Long enough that guessing over the internet can't work, so no lockout is needed. */
export const MIN_FIXED_CODE = 10;

/** The code all staff share, from FIXED_SIGN_IN_CODE. Null when it isn't set: codes are then emailed. */
export const fixedCode = () => process.env.FIXED_SIGN_IN_CODE?.trim() || null;

/** False for a wrong code, and always false when the configured code is missing or too short. */
export function isFixedCode(typed: string): boolean {
  const code = fixedCode();
  if (!code || code.length < MIN_FIXED_CODE) return false;
  const hash = (v: string) => createHash("sha256").update(v).digest();
  return timingSafeEqual(hash(typed.trim()), hash(code));
}
