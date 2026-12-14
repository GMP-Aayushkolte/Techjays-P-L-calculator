import { describe, expect, it } from "vitest";
import { detectInput } from "./input-kind";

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
