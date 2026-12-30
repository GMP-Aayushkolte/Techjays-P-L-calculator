import { createHmac, timingSafeEqual } from "node:crypto";

const LIFE_MS = 45 * 60_000;

const sign = (text: string, key: string) => createHmac("sha256", key).update(`staff-count:${text}`).digest("base64url");

/** A pass for one count of one company, valid for 45 minutes. Only this server can make one. */
export function makePass(companyId: string, key: string, now = Date.now()): string {
  const text = `${companyId}.${now}`;
  return `${text}.${sign(text, key)}`;
}

/** The company a pass was made for and when, or null when it is forged or too old. */
export function readPass(pass: unknown, key: string, now = Date.now()): { companyId: string; madeAt: number } | null {
  const [companyId, at, mark, extra] = String(pass ?? "").split(".");
  if (!companyId || !at || !mark || extra !== undefined) return null;
  const want = Buffer.from(sign(`${companyId}.${at}`, key));
  const got = Buffer.from(mark);
  if (want.length !== got.length || !timingSafeEqual(want, got)) return null;
  const madeAt = Number(at);
  return now - madeAt <= LIFE_MS && madeAt <= now ? { companyId, madeAt } : null;
}
