import { describe, expect, it } from "vitest";
import {
  AREAS,
  alignStaff,
  calculate,
  costToday,
  DEFAULT_SETTINGS,
  hoursToday,
  resolveSettings,
  type Inputs,
} from "./calculator";

const s = { ...DEFAULT_SETTINGS };

// GPRS as on the reference sheet "how the Quote-to-Win value is calculated".
const gprs: Inputs = {
  total_employees: 980,
  locations: 35,
  growth_12m_pct: 6.25,
  dept_estimating: 39,
  dept_admin: 88,
  dept_sales: 59,
  dept_finance: 29,
  dept_customer_service: 59,
  dept_hr: 20,
  dept_operations: 686,
};
const base = { inputs: gprs, settings: s };
const row = (r: ReturnType<typeof calculate>, id: string) => r.rows.find((x) => x.id === id)!;

describe("matches the reference sheet for GPRS", () => {
  const r = calculate(base);

  it("cost per employee = $46.89 × 2,080", () => {
    expect(r.costPerEmployee).toBeCloseTo(97_531.2, 1);
  });
  it("B1 estimating: 39 × 2,080 × 60% × 70% = 34,070 h → 16.38 people → $1.60M", () => {
    const b1 = row(r, "B1");
    expect(b1.hoursSaved).toBeCloseTo(34_070.4, 1);
    expect(b1.people).toBeCloseTo(16.38, 2);
    expect(b1.savedPerYear / 1000).toBeCloseTo(1597.6, 0);
  });
  it("B3 documents: 88 admin × 2,080 × 25% × 72.7% = 33,280 h → $1.56M", () => {
    const b3 = row(r, "B3");
    expect(b3.hoursSaved).toBeCloseTo(33_280, 0);
    expect(b3.people).toBeCloseTo(16, 2);
    expect(b3.savedPerYear / 1000).toBeCloseTo(1560.5, 0);
  });
  it("B1 and B3 together save $3.16M a year, before the cap", () => {
    expect((row(r, "B1").savedPerYear + row(r, "B3").savedPerYear) / 1e6).toBeCloseTo(3.16, 2);
  });
});

it("hours today = staff × time on task × work hours, and × the rate = cost today", () => {
  const r = calculate({ inputs: { dept_customer_service: 5 }, settings: s });
  const b7 = row(r, "B7");
  expect(hoursToday(b7, r)).toBeCloseTo(4160, 6); // 5 × 40% × 2,080
  expect(costToday(b7, r)).toBeCloseTo(4160 * 46.89, 6);
  expect(hoursToday(row(r, "B1"), r)).toBe(0); // no staff
});

describe("areas", () => {
  it("counts every area, and never revenue from a higher win rate (B2)", () => {
    const r = calculate(base);
    expect(r.rows.map((x) => x.id)).toEqual(AREAS.map((a) => a.id));
    expect(AREAS.some((a) => a.id === "B2")).toBe(false);
    expect(r.costSavings).toBeCloseTo(
      r.rows.reduce((a, x) => a + x.counted, 0),
      6,
    );
  });
});

describe("discovery inputs replace assumptions", () => {
  it("estimates × minutes replace staff × hours × share", () => {
    const r = calculate({ ...base, inputs: { ...gprs, estimates_per_year: 2400, minutes_per_estimate: 240 } });
    const b1 = row(r, "B1");
    expect(b1.basis).toBe("discovery");
    expect(b1.hoursSaved).toBeCloseTo(((2400 * 240) / 60) * 0.7, 6);
  });
});

describe("edge cases", () => {
  it("empty inputs give zeros, not NaN", () => {
    const r = calculate({ ...base, inputs: {} });
    expect(Number.isNaN(r.threeYearValue)).toBe(false);
    expect(r.rows.every((x) => x.basis === "missing")).toBe(true);
  });
  it("database settings override defaults", () => {
    const st = resolveSettings([
      { key: "cost_per_hour", value: "50" },
      { key: "unknown", value: 1 },
    ]);
    expect(st.cost_per_hour).toBe(50);
    expect(st.work_hours_year).toBe(2080);
  });
  it("ignores the retired safety cut still in the database", () => {
    const st = resolveSettings([{ key: "safety_cut", value: "0.6" }]);
    const b7 = row(calculate({ inputs: { dept_customer_service: 5 }, settings: st }), "B7");
    expect(b7.hoursSaved).toBeCloseTo(5 * 0.4 * 2080 * 0.4, 6); // 1,664 h, nothing taken off
  });
});

describe("credibility caps", () => {
  it("GPRS: only estimating and admin reach the cap", () => {
    const r = calculate(base);
    expect(r.flags).toEqual([]);
    expect(r.caps).toHaveLength(2);
    expect(r.caps[0].text).toContain("B1 would free");
    expect(r.caps[1].text).toContain("B3 + B4 would free");
    expect(row(r, "B8").counted).toBeCloseTo(row(r, "B8").savedPerYear, 6);
  });

  it("a team at exactly 30% is not capped", () => {
    // Finance: 35% × 40% + 20% × 80% = 30%.
    for (let staff = 1; staff <= 200; staff++)
      expect(calculate({ inputs: { dept_finance: staff }, settings: s }).caps).toEqual([]);
  });

  it("one department frees at most 30% of its people", () => {
    const r = calculate({ ...base, settings: { ...s, share_estimating: 1 } });
    const b1 = row(r, "B1");
    expect(b1.people).toBeCloseTo(39 * 0.7, 6); // 27.3 people before the cap
    expect(b1.counted).toBeCloseTo(39 * 0.3 * r.costPerEmployee, 2); // 11.7 people counted
    expect(r.caps).toHaveLength(2); // and admin, as above
    expect(r.caps[0].text).toContain("counted at most 30%");
  });
});

describe("3 years", () => {
  it("year 1 counts the months live, years 2 and 3 the full saving", () => {
    const r = calculate(base);
    expect(r.year1Value).toBeCloseTo((r.costSavings * (12 - r.monthsToLive)) / 12, 6);
    expect(r.threeYearValue).toBeCloseTo(r.year1Value + 2 * r.costSavings, 6);
  });
});

describe("staff never add up to more than total employees", () => {
  // Looped: 11 employees, 13 people found across the departments.
  const looped: Inputs = {
    total_employees: 11,
    dept_it: 1,
    dept_admin: 1,
    dept_other: 4,
    dept_management: 3,
    dept_operations: 1,
    dept_engineering: 2,
    dept_customer_service: 1,
    dept_sales: 0,
    dept_finance: 0,
    dept_hr: 0,
  };
  it("scales looked-up counts down to the total, in whole people", () => {
    const a = alignStaff(looped);
    expect(a.found).toBe(13);
    expect(a.scaled).toBe(true);
    const sum = Object.values(a.values).reduce<number>((x, v) => x + (v ?? 0), 0);
    expect(sum).toBe(11);
    Object.values(a.values).forEach((v) => v != null && expect(Number.isInteger(v)).toBe(true));
    expect(a.values.dept_sales).toBe(0); // a 0 stays 0, and stays known
    expect(a.values.dept_estimating).toBeNull(); // no count stays no count
  });
  it("keeps the AE's own numbers and scales only the rest", () => {
    const a = alignStaff({ ...looped, dept_management: 5 }, { dept_management: "manual" });
    expect(a.values.dept_management).toBe(5);
    const sum = Object.values(a.values).reduce<number>((x, v) => x + (v ?? 0), 0);
    expect(sum).toBe(11);
  });
  it("flags when the AE's own numbers alone exceed the total", () => {
    const r = calculate({
      inputs: { total_employees: 10, dept_admin: 12 },
      origins: { dept_admin: "manual" },
      settings: s,
    });
    expect(r.staff.manualOver).toBe(true);
    expect(r.flags.some((f) => f.includes("entered by hand"))).toBe(true);
  });
  it("leaves counts alone when they fit", () => {
    const a = alignStaff(gprs);
    expect(a.scaled).toBe(false);
    expect(a.values.dept_operations).toBe(686);
  });
  it("the calculation uses the aligned staff", () => {
    const r = calculate({
      inputs: { total_employees: 100, dept_admin: 150, dept_other: 50 },
      settings: s,
    });
    expect(r.rows.find((x) => x.id === "B3")!.staff).toBe(75);
    expect(r.staff.values.dept_other).toBe(25);
  });
});

describe("CXO summary numbers match the calculator", () => {
  it("cost today is staff × time on task × hours × rate, and AI saves part of it", () => {
    const r = calculate({
      inputs: gprs,
      settings: DEFAULT_SETTINGS,
    });
    const rows = r.rows.filter((x) => x.basis !== "missing");
    const now = rows.reduce((a, x) => a + costToday(x, r), 0);
    for (const x of rows)
      if (x.basis !== "discovery")
        expect(costToday(x, r)).toBeCloseTo(x.staff * x.timeShare * r.hoursYear * r.costPerHour, 6);
    expect(r.costSavings).toBeGreaterThan(0);
    expect(r.costSavings).toBeLessThan(now);
  });
});
