// Mirrors the "Detect Input Type" node in the n8n workflow, so the app can
// validate and explain the input before spending a lookup.
type InputKind = "email" | "linkedin_person" | "linkedin_company" | "domain" | "company_name" | "unknown";

const FREE_EMAIL_DOMAINS = [
  "gmail.com",
  "googlemail.com",
  "yahoo.com",
  "outlook.com",
  "hotmail.com",
  "live.com",
  "msn.com",
  "icloud.com",
  "me.com",
  "aol.com",
  "proton.me",
  "protonmail.com",
  "rediffmail.com",
];

export const cleanDomain = (s: string) =>
  s
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/^www\./, "")
    .split(/[/?#]/)[0];

export function detectInput(raw: string): { kind: InputKind; domain: string | null; freeEmail: boolean } {
  const v = raw.trim();
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) {
    const domain = v.toLowerCase().split("@")[1];
    return { kind: "email", domain, freeEmail: FREE_EMAIL_DOMAINS.includes(domain) };
  }
  if (/linkedin\.com\/in\//i.test(v)) return { kind: "linkedin_person", domain: null, freeEmail: false };
  if (/linkedin\.com\/company\//i.test(v)) return { kind: "linkedin_company", domain: null, freeEmail: false };
  if (/^[^\s]+\.[a-z]{2,}(\/.*)?$/i.test(v.replace(/^https?:\/\//i, "")))
    return { kind: "domain", domain: cleanDomain(v), freeEmail: false };
  if (v.length > 1) return { kind: "company_name", domain: null, freeEmail: false };
  return { kind: "unknown", domain: null, freeEmail: false };
}

/** Why an input can't start a paid lookup, or null when it can. */
export function unqualifiedReason(detected: ReturnType<typeof detectInput>): string | null {
  if (detected.kind === "email" && detected.freeEmail)
    return "That's a personal email address. Enter a work email, the company's LinkedIn page or its website.";
  if (detected.kind === "company_name" || detected.kind === "unknown")
    return "Enter a work email, a LinkedIn URL or the company website.";
  return null;
}
