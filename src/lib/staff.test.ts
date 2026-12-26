import { describe, expect, it } from "vitest";
import { isPublicPath, isStaffEmail, safeNext, staffDomains } from "./staff";

const DOMAINS = staffDomains("techjays.com, Example.com");

describe("isStaffEmail", () => {
  it("accepts our own domains, whatever the case", () => {
    expect(isStaffEmail("ae@techjays.com", DOMAINS)).toBe(true);
    expect(isStaffEmail(" AE@EXAMPLE.com ", DOMAINS)).toBe(true);
  });
  it("allows only techjays.com unless told otherwise", () => {
    expect(staffDomains(undefined)).toEqual(["techjays.com"]);
  });
  it("refuses other domains, lookalikes and malformed addresses", () => {
    for (const bad of [
      "a@gmail.com",
      "a@techjays.com.evil.com",
      "a@eviltechjays.com",
      "a@x@techjays.com",
      "@techjays.com",
      "",
      null,
    ])
      expect(isStaffEmail(bad, DOMAINS)).toBe(false);
  });
});

describe("safeNext", () => {
  it("keeps paths on this site", () => {
    expect(safeNext("/sessions/abc?pending=clay")).toBe("/sessions/abc?pending=clay");
  });
  it("never leaves the site", () => {
    for (const bad of [
      "https://evil.com",
      "//evil.com",
      "/\\evil.com",
      "/\t/evil.com",
      "/.//evil.com",
      "javascript:alert(1)",
      null,
      ["/a"],
    ])
      expect(safeNext(bad)).toBe("/");
  });
});

describe("isPublicPath", () => {
  it("opens only the sign-in, privacy, shared summary and prospect pages", () => {
    for (const p of [
      "/login",
      "/privacy",
      "/share/123",
      "/p/abc",
      "/api/p/abc",
      "/s/abc",
      "/api/shares/abc",
      "/api/opened/abc",
    ])
      expect(isPublicPath(p)).toBe(true);
    for (const p of [
      "/",
      "/sessions/1",
      "/companies/1",
      "/api/lookup",
      "/cxo-opening",
      "/share",
      "/p",
      "/p/abc/x",
      "/api/p",
      "/api/p/abc/x",
      "/s",
      "/s/abc/x",
      "/api/shares",
      "/api/sessions/abc",
      "/preview",
      "/loginx",
    ])
      expect(isPublicPath(p)).toBe(false);
  });
});
