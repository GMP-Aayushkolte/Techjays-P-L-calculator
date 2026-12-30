import { describe, expect, it } from "vitest";
import type { DbSource } from "./fields";
import { fullCountStamp, staffWaitMs } from "./staff-count";

const fact = (field_key: string, source: DbSource, fetched_at: string) => ({ field_key, source, fetched_at });

describe("fullCountStamp", () => {
  it("does not take the quick department totals for the full count", () => {
    expect(fullCountStamp([fact("dept_finance", "apollo", "2026-12-30T10:00:00Z")])).toBe("");
    expect(fullCountStamp([fact("dept_sales", "moldsets", "2026-12-30T10:00:00Z")])).toBe("");
  });
  it("gives the time of the full count", () => {
    const at = "2026-12-30T10:09:00Z";
    expect(
      fullCountStamp([fact("dept_finance", "apollo", "2026-12-30T10:00:00Z"), fact("dept_other", "apollo", at)]),
    ).toBe(at);
  });
});

describe("staffWaitMs", () => {
  it("waits longer for a big company's first full count only", () => {
    expect(staffWaitMs(44_000, false)).toBe(30 * 60_000);
    expect(staffWaitMs(44_000, true)).toBe(8 * 60_000);
    expect(staffWaitMs(300, false)).toBe(8 * 60_000);
    expect(staffWaitMs(null, false)).toBe(8 * 60_000);
  });
});
