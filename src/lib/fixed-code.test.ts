import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { matchesFixedCode } from "./fixed-code";

const hash = createHash("sha256").update("example-code-1").digest("hex");

describe("fixed sign-in code", () => {
  it("accepts only the exact code", () => {
    expect(matchesFixedCode(" example-code-1 ", hash)).toBe(true);
    for (const bad of ["", "example-code-2", "EXAMPLE-CODE-1", hash]) expect(matchesFixedCode(bad, hash)).toBe(false);
    for (const broken of ["", "zz", hash.slice(2)]) expect(matchesFixedCode("example-code-1", broken)).toBe(false);
  });
});
