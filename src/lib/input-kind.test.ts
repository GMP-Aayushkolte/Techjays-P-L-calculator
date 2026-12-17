import { describe, expect, it } from "vitest";
import { detectInput, unqualifiedReason } from "./input-kind";

describe("detectInput", () => {
  it.each([
    ["jane@gprsinc.com", "email", "gprsinc.com"],
    ["https://www.linkedin.com/in/jane-doe/", "linkedin_person", null],
    ["https://linkedin.com/company/gprs", "linkedin_company", null],
    ["https://www.gp-radar.com/about", "domain", "gp-radar.com"],
    ["gp-radar.com", "domain", "gp-radar.com"],
    ["Ground Penetrating Radar Systems", "company_name", null],
  ])("%s → %s", (input, kind, domain) => {
    const r = detectInput(input);
    expect(r.kind).toBe(kind);
    expect(r.domain).toBe(domain);
  });

  it("flags free email domains", () => {
    expect(detectInput("someone@gmail.com").freeEmail).toBe(true);
    expect(detectInput("someone@gprsinc.com").freeEmail).toBe(false);
  });
});

describe("only qualified inputs start a paid lookup", () => {
  it("accepts work emails, LinkedIn links and websites", () => {
    for (const v of ["ana@gprsinc.com", "linkedin.com/company/gprs", "linkedin.com/in/ana", "gprsinc.com"])
      expect(unqualifiedReason(detectInput(v))).toBeNull();
  });
  it("turns away personal emails and bare company names", () => {
    expect(unqualifiedReason(detectInput("someone@gmail.com"))).toMatch(/personal email/);
    expect(unqualifiedReason(detectInput("GPRS Inc"))).toMatch(/work email/);
  });
});
