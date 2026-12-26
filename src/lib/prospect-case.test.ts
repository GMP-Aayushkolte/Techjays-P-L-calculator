import { describe, expect, it } from "vitest";
import { COUNTED_AREAS, DEFAULT_SETTINGS, calculate } from "./calculator";
import { NO_EDITS, canEdit, cleanEdits, prospectBase, prospectResult } from "./prospect-case";

// The teams found add up to more than the headcount, so the calculator scales them down.
const inputs = { total_employees: 100, dept_admin: 80, dept_finance: 60, dept_sales: 40, avg_job_value: 9999 };
const origins = Object.fromEntries(Object.keys(inputs).map((k) => [k, "apollo"]));
const base = prospectBase(inputs, origins, DEFAULT_SETTINGS);
const start = prospectResult(base, NO_EDITS).r;
const row = (r: typeof start, dept: string) => r.rows.find((x) => x.dept === dept && x.kind === "hours")!;

describe("prospect case", () => {
  it("starts at the AE's exact numbers", () => {
    const ae = calculate({ inputs, origins, settings: DEFAULT_SETTINGS, areas: COUNTED_AREAS, scenario: "base" });
    expect(ae.staff.scaled).toBe(true);
    expect(start.annualValue).toBe(ae.annualValue);
    expect(start.threeYearValue).toBe(ae.threeYearValue);
  });
  it("sends only what the page needs", () => {
    expect(base.inputs).not.toHaveProperty("total_employees");
    expect(base.inputs).not.toHaveProperty("avg_job_value");
  });
  it("changes the edited team and leaves the others alone", () => {
    const r = prospectResult(base, { inputs: { dept_admin: 90 }, settings: {} }).r;
    expect(row(r, "dept_admin").staff).toBe(90);
    expect(row(r, "dept_finance").staff).toBe(row(start, "dept_finance").staff);
    expect(r.costSavings).toBeGreaterThan(start.costSavings);
  });
  it("uses the prospect's time on task and cost per hour", () => {
    const r = prospectResult(base, { inputs: {}, settings: { share_invoicing: 0.7, "rate:dept_finance": 100 } }).r;
    expect(row(r, "dept_finance").rate).toBe(100);
    expect(r.rows.find((x) => x.id === "B5")!.share).toBe(0.7);
  });
});

describe("cleanEdits", () => {
  it("locks Techjays' own assumptions", () => {
    for (const k of [
      "cut_documents",
      "safety_cut",
      "cap_dept_share",
      "work_hours_year",
      "total_employees",
      "__proto__",
    ])
      expect(canEdit(k)).toBe(false);
    expect(cleanEdits({ settings: { safety_cut: 1, share_invoicing: 0.3 }, inputs: { total_employees: 5 } })).toEqual({
      inputs: {},
      settings: { share_invoicing: 0.3 },
    });
  });
  it("drops impossible numbers and junk", () => {
    expect(
      cleanEdits({
        inputs: { dept_sales: -1, dept_admin: "5", dept_hr: 1e12, dept_it: 3 },
        settings: { share_invoicing: 1.5, "rate:dept_sales": 1e6, dept_it: 4 },
      }),
    ).toEqual({ inputs: { dept_it: 3 }, settings: {} });
    for (const junk of [null, "x", 5, [], { inputs: [1], settings: "x" }]) expect(cleanEdits(junk)).toEqual(NO_EDITS);
  });
});
