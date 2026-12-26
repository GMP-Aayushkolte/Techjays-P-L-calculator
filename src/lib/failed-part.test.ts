import { describe, expect, it } from "vitest";
import { failedPart } from "./failed-part";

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
