// Mirrors the "Detect Input Type" node in the n8n workflow, so the app can
// validate and explain the input before spending a lookup.
export type InputKind = "email" | "linkedin_person" | "linkedin_company" | "domain" | "company_name" | "unknown";

export const FREE_EMAIL_DOMAINS = [
  "gmail.com", "googlemail.com", "yahoo.com", "outlook.com", "hotmail.com", "live.com", "msn.com",
  "icloud.com", "me.com", "aol.com", "proton.me", "protonmail.com", "rediffmail.com",
];

export const cleanDomain = (s: string) =>
  s.toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").split(/[/?#]/)[0];

export function detectInput(raw: string): { kind: InputKind; domain: string | null; freeEmail: boolean } {
  const v = raw.trim();
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) {
    const domain = v.toLowerCase().split("@")[1];
    return { kind: "email", domain, freeEmail: FREE_EMAIL_DOMAINS.includes(domain) };
  }
  if (/linkedin\.com\/in\//i.test(v)) return { kind: "linkedin_person", domain: null, freeEmail: false };
  if (/linkedin\.com\/company\//i.test(v)) return { kind: "linkedin_company", domain: null, freeEmail: false };
  if (/^[^\s]+\.[a-z]{2,}(\/.*)?$/i.test(v.replace(/^https?:\/\//i, ""))) return { kind: "domain", domain: cleanDomain(v), freeEmail: false };
  if (v.length > 1) return { kind: "company_name", domain: null, freeEmail: false };
  return { kind: "unknown", domain: null, freeEmail: false };
}

export const KIND_LABEL: Record<InputKind, string> = {
  email: "Work email",
  linkedin_person: "LinkedIn person",
  linkedin_company: "LinkedIn company",
  domain: "Website",
  company_name: "Company name",
  unknown: "Unknown",
};
