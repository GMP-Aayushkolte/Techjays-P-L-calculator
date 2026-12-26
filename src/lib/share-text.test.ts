import { describe, expect, it } from "vitest";
import { cleanEmail, cleanName, shareEmail } from "./share-text";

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
  it("escapes what goes into the email", () => {
    const { html } = shareEmail({ sender: "O'Neil", company: 'A&B <img src="x">', url: "https://x.test/s/1" });
    expect(html).not.toContain("<img");
    expect(html).toContain("O&#39;Neil");
  });
});
