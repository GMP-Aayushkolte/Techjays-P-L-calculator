import { describe, expect, it } from "vitest";
import { pickEmailSettings } from "./email-settings";

const env = { RESEND_API_KEY: "re_env", EMAIL_FROM: "env@example.com" };

describe("pickEmailSettings", () => {
  it("uses the row saved in Supabase first, without stray spaces", () => {
    const row = { resend_key: " re_saved_1\n", sender: "V <saved@example.com> " };
    expect(pickEmailSettings(row, env)).toEqual({ key: "re_saved_1", from: "V <saved@example.com>" });
  });
  it("falls back to the server's settings", () => {
    const expected = { key: "re_env", from: "env@example.com" };
    expect(pickEmailSettings(null, env)).toEqual(expected);
    expect(pickEmailSettings({ resend_key: null, sender: null }, env)).toEqual(expected);
  });
  it("names what is missing or wrong without showing it", () => {
    expect(pickEmailSettings(null, {})).toEqual({ missing: "the Resend key and the sender address" });
    expect(pickEmailSettings({ resend_key: "", sender: "a@example.com" }, {})).toEqual({ missing: "the Resend key" });
    expect(JSON.stringify(pickEmailSettings({ resend_key: "oops", sender: "a@example.com" }, {}))).not.toContain(
      "oops",
    );
  });
});
