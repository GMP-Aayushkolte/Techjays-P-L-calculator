import { afterEach, describe, expect, it, vi } from "vitest";
import { fixedCode, isFixedCode } from "./fixed-code";

afterEach(() => vi.unstubAllEnvs());

describe("fixed sign-in code", () => {
  it("accepts only the exact code", () => {
    vi.stubEnv("FIXED_SIGN_IN_CODE", " example-code-1 ");
    expect(isFixedCode("example-code-1 ")).toBe(true);
    for (const bad of ["", "example-code-2", "example-code", "EXAMPLE-CODE-1"]) expect(isFixedCode(bad)).toBe(false);
  });
  it("lets nobody in when the code is missing or too short", () => {
    vi.stubEnv("FIXED_SIGN_IN_CODE", "");
    expect(fixedCode()).toBeNull();
    expect(isFixedCode("")).toBe(false);
    vi.stubEnv("FIXED_SIGN_IN_CODE", "123456");
    expect(isFixedCode("123456")).toBe(false);
  });
});
