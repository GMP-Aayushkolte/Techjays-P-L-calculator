import { describe, expect, it } from "vitest";
import { cleanEmail, cleanName, prospectEmail, shareEmail } from "./share-text";

describe("share details", () => {
  it("accepts ordinary names", () => {
    for (const n of ["Jane Smith", "J. R. O'Neil", "José", "Anne-Marie (CFO)", "李雷"]) expect(cleanName(n)).toBe(n);
  });
  it("refuses web addresses, markup and line breaks in a name", () => {
    for (const n of [
      "",
      " ",
      "evil.com",
      "Win at evil.com",
      "http://x",
      "<b>Jane</b>",
      "Jane\nBcc: x",
      "a".repeat(61),
      5,
    ])
      expect(cleanName(n)).toBeNull();
  });
  it("accepts one plain email address", () => {
    expect(cleanEmail(" Jane@Acme.co.uk ")).toBe("jane@acme.co.uk");
    for (const e of ["", "jane", "a@b", "a@b.com,c@d.com", "Jane <a@b.com>", "a@b.com\nx", null])
      expect(cleanEmail(e)).toBeNull();
  });
  it("writes to the prospect with or without the AE's name", () => {
    const url = "https://x.test/p/1";
    const mail = prospectEmail({ from: null, company: "A&B <b>", url });
    expect(mail.text).toContain("\n\nTechjays prepared an AI business case for A&B <b>.");
    expect(mail.text).toContain(url);
    expect(mail.html).not.toContain("<b>");
    expect(prospectEmail({ from: "Jo", company: "A", url }).text).toContain("Jo at Techjays prepared");
  });
  it("escapes what goes into the email", () => {
    const { html } = shareEmail({ sender: "O'Neil", company: 'A&B <img src="x">', url: "https://x.test/s/1" });
    expect(html).not.toContain("<img");
    expect(html).toContain("O&#39;Neil");
  });
});
