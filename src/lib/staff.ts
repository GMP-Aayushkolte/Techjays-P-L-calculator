export const SIGNED_OUT = "You're signed out. Reload the page and sign in again.";

/** Email domains allowed to sign in when STAFF_EMAIL_DOMAINS is not set. */
const DEFAULT_DOMAINS = "techjays.com";

export const staffDomains = (setting = process.env.STAFF_EMAIL_DOMAINS || DEFAULT_DOMAINS): string[] =>
  setting
    .split(",")
    .map((d) => d.trim().toLowerCase())
    .filter(Boolean);

/** True when the address belongs to one of our own domains (exact match: subdomains and lookalikes are refused). */
export function isStaffEmail(email: string | null | undefined, domains = staffDomains()): boolean {
  const parts = (email ?? "").trim().toLowerCase().split("@");
  return parts.length === 2 && !!parts[0] && domains.includes(parts[1]);
}

/** Where to go after signing in: only a path on this site, never another website. */
export function safeNext(next: unknown): string {
  if (typeof next !== "string" || !next.startsWith("/")) return "/";
  try {
    const url = new URL(next, "http://local.invalid");
    if (url.origin !== "http://local.invalid" || url.pathname.startsWith("//")) return "/";
    return url.pathname + url.search;
  } catch {
    return "/";
  }
}

/** Pages anyone can open. Everything else needs a staff sign-in, so new pages are private by default. */
export function isPublicPath(pathname: string): boolean {
  return (
    pathname === "/login" ||
    pathname === "/privacy" ||
    /^\/(share|p|s|api\/p|api\/shares|api\/opened)\/[^/]+$/.test(pathname)
  );
}
