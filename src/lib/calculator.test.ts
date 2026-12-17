import { describe, expect, it } from "vitest";
import {
  alignStaff,
  calculate,
  COUNTED_AREAS,
  costToday,
  DEFAULT_SETTINGS,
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
const base = { inputs: gprs, settings: s, areas: ["B1", "B2", "B3"], scenario: "base" as const };
const row = (r: ReturnType<typeof calculate>, id: string) => r.rows.find((x) => x.id === id)!;

describe("matches the reference sheet for GPRS", () => {
  const r = calculate(base);

  it("cost per employee = $46.89 × 2,080", () => {
    expect(r.costPerEmployee).toBeCloseTo(97_531.2, 1);
  });
  it("B1 estimating: 39 × 2,080 × 60% × 70% × 0.6 = 20,442 h → 9.83 people → $959k", () => {
    const b1 = row(r, "B1");
    expect(b1.hoursSaved).toBeCloseTo(20_442.24, 1);
    expect(b1.people).toBeCloseTo(9.83, 2);
    expect(b1.savedPerYear / 1000).toBeCloseTo(958.5, 0);
  });
  it("B3 documents: 88 admin × 2,080 × 25% × 72.7% × 0.6 = 19,968 h → $936k", () => {
    const b3 = row(r, "B3");
    expect(b3.hoursSaved).toBeCloseTo(19_968, 0);
    expect(b3.people).toBeCloseTo(9.6, 2);
    expect(b3.savedPerYear / 1000).toBeCloseTo(936.3, 0);
  });
  it("B2 win rate: 59 × $1.2M × 50% × 27% × 0.6 = $5.73M new revenue → $1.72M profit", () => {
    const b2 = row(r, "B2");
    expect(b2.newRevenue).toBeCloseTo(5_734_800, 0);
    expect(b2.profitPerYear).toBeCloseTo(1_720_440, 0);
  });
  it("adds up to the annual and year-1 value", () => {
    expect(r.costSavings / 1e6).toBeCloseTo(1.89, 2);
    expect(r.annualValue / 1e6).toBeCloseTo(3.62, 2);
    expect(r.year1Value / 1e6).toBeCloseTo(2.71, 2);
  });
});

describe("areas", () => {
  it("only ticked areas count", () => {
    const r = calculate({ ...base, areas: ["B5", "B8"] });
    expect(r.rows.filter((x) => x.inPitch).map((x) => x.id)).toEqual(["B5", "B8"]);
    expect(r.annualValue).toBeCloseTo(row(r, "B5").savedPerYear + row(r, "B8").savedPerYear, 6);
  });
  it("no areas: no value", () => {
    const r = calculate({ ...base, areas: [] });
    expect(r.annualValue).toBe(0);
    expect(r.threeYearValue).toBe(0);
  });
  it("falls back to the old pitch when no areas are saved", () => {
    const r = calculate({ inputs: gprs, settings: s, pitch: "C1", scenario: "base" });
    expect(r.rows.filter((x) => x.inPitch).map((x) => x.id)).toEqual(["B1", "B2", "B3", "B13"]);
  });
  it("lists only settings the ticked areas use", () => {
    const r = calculate(base);
    expect(r.usedSettings).toContain("share_estimating");
    expect(r.usedSettings).not.toContain("share_dispatch");
    expect(r.usedSettings).not.toContain("cut_default");
  });
});

describe("discovery inputs replace assumptions", () => {
  it("estimates × minutes replace staff × hours × share", () => {
    const r = calculate({ ...base, inputs: { ...gprs, estimates_per_year: 2400, minutes_per_estimate: 240 } });
    const b1 = row(r, "B1");
    expect(b1.basis).toBe("discovery");
    expect(b1.hoursSaved).toBeCloseTo(((2400 * 240) / 60) * 0.7 * 0.6, 6);
    expect(r.usedSettings).not.toContain("share_estimating");
  });
  it("win rates and job value replace sales per person and bid share", () => {
    const r = calculate({
      ...base,
      inputs: { ...gprs, estimates_per_year: 2400, win_rate_pct: 18, target_win_rate_pct: 23, avg_job_value: 45_000 },
    });
    const b2 = row(r, "B2");
    expect(b2.basis).toBe("discovery");
    expect(b2.newRevenue).toBeCloseTo(2400 * 45_000 * 0.05, 4);
    expect(b2.profitPerYear).toBeCloseTo(2400 * 45_000 * 0.05 * 0.3, 4);
    expect(r.usedSettings).not.toContain("bookings_per_rep");
  });
});

describe("edge cases", () => {
  it("scenarios order low < base < high", () => {
    const lo = calculate({ ...base, scenario: "low" });
    const hi = calculate({ ...base, scenario: "high" });
    const mid = calculate(base);
    expect(lo.annualValue).toBeLessThan(mid.annualValue);
    expect(hi.annualValue).toBeGreaterThan(mid.annualValue);
  });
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
});

describe("credibility caps", () => {
  it("GPRS needs no cap and raises no flag", () => {
    const r = calculate(base);
    expect(r.caps).toEqual([]);
    expect(r.flags).toEqual([]);
    expect(row(r, "B1").counted).toBeCloseTo(row(r, "B1").savedPerYear, 6);
  });

  it("one department frees at most 30% of its people", () => {
    const r = calculate({ ...base, settings: { ...s, share_estimating: 1 } });
    const b1 = row(r, "B1");
    expect(b1.people).toBeCloseTo(39 * 0.7 * 0.6, 6); // 16.4 people before the cap
    expect(b1.counted).toBeCloseTo(39 * 0.3 * r.costPerEmployee, 2); // 11.7 people counted
    expect(r.caps[0].key).toBe("cap_dept_share");
  });

  it("profit on new revenue counts at most the cost savings", () => {
    const r = calculate({ ...base, inputs: { ...gprs, dept_sales: 590 } });
    expect(r.profitNewRevenue).toBeCloseTo(r.costSavings, 2);
    expect(row(r, "B2").profitPerYear).toBeGreaterThan(r.costSavings);
    expect(r.caps.some((c) => c.key === "cap_upside_ratio")).toBe(true);
  });
});

describe("3 years", () => {
  it("year 1 counts the months live, years 2 and 3 the full annual value", () => {
    const r = calculate(base);
    expect(r.year1Value).toBeCloseTo((r.annualValue * (12 - r.monthsToLive)) / 12, 6);
    expect(r.threeYearValue).toBeCloseTo(r.year1Value + 2 * r.annualValue, 6);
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
      areas: ["B3"],
      scenario: "base",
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
      areas: ["B3"],
      scenario: "base",
    });
    expect(r.rows.find((x) => x.id === "B3")!.staff).toBe(75);
    expect(r.staff.values.dept_other).toBe(25);
  });
});

describe("CXO summary numbers match the calculator", () => {
  it("counts no win-rate (sales) revenue, only cost savings", () => {
    expect(COUNTED_AREAS).not.toContain("B2");
  });
  it("cost today is staff × time on task × hours × rate, and AI saves part of it", () => {
    const r = calculate({
      inputs: gprs,
      settings: DEFAULT_SETTINGS,
      areas: COUNTED_AREAS,
      scenario: "base",
    });
    const rows = r.rows.filter((x) => x.inPitch && x.kind === "hours" && x.basis !== "missing");
    const now = rows.reduce((a, x) => a + costToday(x, r), 0);
    for (const x of rows)
      if (x.basis !== "discovery")
        expect(costToday(x, r)).toBeCloseTo(x.staff * x.share * r.hoursYear * r.costPerHour, 6);
    expect(r.costSavings).toBeGreaterThan(0);
    expect(r.costSavings).toBeLessThan(now);
    expect(r.annualValue).toBeCloseTo(r.costSavings, 6);
  });
});
