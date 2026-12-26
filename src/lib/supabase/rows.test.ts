import { describe, expect, it } from "vitest";
import { GUEST_EMAIL, authorName } from "./rows";

describe("authorName", () => {
  it("names the person, or their address without a name", () => {
    expect(authorName([{ full_name: "Jo", email: "jo@techjays.com" }])).toBe("Jo");
    expect(authorName({ full_name: null, email: "jo@techjays.com" })).toBe("jo@techjays.com");
  });
  it("never shows the shared guest as a person", () => {
    expect(authorName({ full_name: "Guest", email: GUEST_EMAIL })).toBeNull();
    expect(authorName(null)).toBeNull();
  });
});
