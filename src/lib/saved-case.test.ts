import { describe, expect, it } from "vitest";
import { DEFAULT_SETTINGS, calculate, COUNTED_AREAS } from "./calculator";
import { openSavedCase } from "./saved-case";

// Departments add up to far more than total employees, which makes the calculator warn the AE.
const values = { total_employees: 10, dept_admin: 400, dept_finance: 400, dept_sales: 400 };
const row = {
  inputs: {
    overrides: { safety_cut: 0.5 },
    company: { name: "Acme", domain: "acme.com" },
    fields: Object.entries(values).map(([field, value]) => ({ field, value, origin: "manual", note: "private note" })),
  },
  settings: DEFAULT_SETTINGS,
  outputs: { version: 2 },
  computed_at: "2026-12-01T12:00:00Z",
};
const direct = calculate({
  inputs: values,
  origins: Object.fromEntries(Object.keys(values).map((k) => [k, "manual"])),
  settings: { ...DEFAULT_SETTINGS, safety_cut: 0.5 },
  areas: COUNTED_AREAS,
  scenario: "base",
});

describe("openSavedCase", () => {
  it("matches the calculator number for number", () => {
    const { figures } = openSavedCase(row);
    expect(figures!.r.annualValue).toBe(direct.annualValue);
    expect(figures!.r.rows).toEqual(direct.rows);
    expect(figures!.settings.safety_cut).toBe(0.5);
  });
  it("leaves out what is meant for the AE only", () => {
    expect(direct.flags.length + direct.caps.length).toBeGreaterThan(0);
    const { figures } = openSavedCase(row);
    expect(figures!.r.flags).toEqual([]);
    expect(figures!.r.caps).toEqual([]);
    expect(JSON.stringify(openSavedCase(row))).not.toContain("private note");
  });
  it("has no figures for results saved by an earlier version", () => {
    expect(openSavedCase({ ...row, outputs: { version: 1 } }).figures).toBeNull();
  });
});
