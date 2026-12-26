import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { failedPart, matchesFixedCode } from "./fixed-code";

const hash = createHash("sha256").update("example-code-1").digest("hex");

describe("fixed sign-in code", () => {
  it("accepts only the exact code", () => {
    expect(matchesFixedCode(" example-code-1 ", hash)).toBe(true);
    for (const bad of ["", "example-code-2", "EXAMPLE-CODE-1", hash]) expect(matchesFixedCode(bad, hash)).toBe(false);
    for (const broken of ["", "zz", hash.slice(2)]) expect(matchesFixedCode("example-code-1", broken)).toBe(false);
  });
});

describe("failedPart", () => {
  it("names the part that failed without its details", () => {
    expect(failedPart(new Error("Resend refused the email (HTTP 403): only to me@x.com"))).toBe(
      "email service, error 403",
    );
    const auth = Object.assign(new Error("Database error for me@x.com"), {
      name: "AuthApiError",
      code: "unexpected_failure",
    });
    expect(failedPart(auth)).toBe("Supabase accounts, unexpected_failure");
    expect(failedPart(new Error("secret detail"))).toBe("unknown");
    expect(failedPart(null)).toBe("unknown");
  });
});
