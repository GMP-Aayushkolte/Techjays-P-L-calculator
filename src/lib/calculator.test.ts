import { describe, expect, it } from "vitest";
import { calculate, DEFAULT_SETTINGS, rampForMonth, resolveSettings, YEAR1_RAMP, type Inputs } from "./calculator";

const s = { ...DEFAULT_SETTINGS };

// GPRS demo company: 980 employees, 35 locations, 6.25% growth.
const gprs: Inputs = {
  total_employees: 980,
  locations: 35,
  growth_12m_pct: 6.25,
  dept_sales: 120,
  dept_estimating: 40,
  dept_admin: 60,
  dept_finance: 25,
  dept_customer_service: 30,
  dept_hr: 12,
  dept_operations: 400,
};

const base = { inputs: gprs, settings: s, pitch: "C1" as const, scenario: "base" as const, price: 200_000 };

describe("ramp", () => {
  it("year 1 is 62.5% of a full year", () => {
    expect(YEAR1_RAMP).toBeCloseTo(0.625, 6);
    const months = Array.from({ length: 12 }, (_, i) => rampForMonth(i + 1));
    expect(months.reduce((a, b) => a + b, 0) / 12).toBeCloseTo(0.625, 6);
  });
});

describe("hard savings", () => {
  it("never exceed hires the company would make anyway", () => {
    const r = calculate(base);
    for (const row of r.rows) expect(row.hiresAvoided).toBeLessThanOrEqual(row.hiresPlanned + 1e-9);
    // Estimating: 40 staff × 6.25% = 2.5 hires planned, so at most 2.5 avoided.
    const b1 = r.rows.find((x) => x.id === "B1")!;
    expect(b1.hiresPlanned).toBeCloseTo(2.5, 6);
    expect(b1.hiresAvoided).toBeCloseTo(2.5, 6);
  });

  it("are valued at productive hours × cost per hour, plus cost per hire", () => {
    const r = calculate(base);
    const perHire = 1800 * 46.89 + 5475;
    expect(r.totals.hardPerYear).toBeCloseTo(r.totals.hiresAvoided * perHire, 4);
  });

  it("are zero with no growth, and the freed time shows as capacity not counted", () => {
    const r = calculate({ ...base, inputs: { ...gprs, growth_12m_pct: 0 } });
    expect(r.totals.hardPerYear).toBe(0);
    expect(r.capacityNotCounted.people).toBeGreaterThan(0);
    expect(r.paybackMonths).toBeNull();
  });

  it("total hires planned covers only the pitch's departments", () => {
    const r = calculate(base); // C1 touches estimating (40) and sales (120)
    expect(r.totals.hiresPlanned).toBeCloseTo((40 + 120) * 0.0625, 6);
  });

  it("lists only assumptions that rows in the pitch use", () => {
    const r = calculate(base); // C1: B1, B2, B3
    expect(r.usedAssumptions).not.toContain("share_dispatch");
    expect(r.usedAssumptions).not.toContain("cut_default");
    expect(r.usedAssumptions).toContain("share_proposals");
  });

  it("only count rows in the selected pitch", () => {
    const c1 = calculate(base);
    expect(c1.rows.filter((x) => !x.inPitch).every((x) => x.hardPerYear === 0)).toBe(true);
    const c2 = calculate({ ...base, pitch: "C2" });
    expect(c2.rows.find((x) => x.id === "B1")!.inPitch).toBe(false);
  });

  it("chosen areas override the pitch", () => {
    const r = calculate({ ...base, areas: ["B5", "B8"] });
    expect(r.rows.filter((x) => x.inPitch).map((x) => x.id)).toEqual(["B5", "B8"]);
    const none = calculate({ ...base, areas: [] });
    expect(none.rows.every((x) => !x.inPitch && x.hardPerYear === 0)).toBe(true);
  });
});

describe("discovery inputs replace assumptions", () => {
  it("estimates × minutes replace estimating time-on-task share", () => {
    const r = calculate({ ...base, inputs: { ...gprs, estimates_per_year: 2400, minutes_per_estimate: 240 } });
    const b1 = r.rows.find((x) => x.id === "B1")!;
    expect(b1.basis).toBe("discovery");
    expect(b1.hoursFreed).toBeCloseTo(((2400 * 240) / 60) * 0.7, 6);
    expect(r.usedAssumptions).not.toContain("share_estimating");
  });

  it("win rates and job value replace bookings per rep and bid share", () => {
    const r = calculate({
      ...base,
      inputs: { ...gprs, estimates_per_year: 2400, win_rate_pct: 18, target_win_rate_pct: 23, avg_job_value: 45_000 },
    });
    const b2 = r.rows.find((x) => x.id === "B2")!;
    expect(b2.basis).toBe("discovery");
    expect(b2.upsidePerYear).toBeCloseTo(2400 * 45_000 * 0.05 * 0.3, 4);
    expect(r.usedAssumptions).not.toContain("bookings_per_rep");
    expect(r.usedAssumptions).not.toContain("bid_share");
  });

  it("upside never enters hard savings or ROI", () => {
    const a = calculate(base);
    const b = calculate({ ...base, inputs: { ...gprs, estimates_per_year: 2400, win_rate_pct: 18, target_win_rate_pct: 40, avg_job_value: 90_000 } });
    expect(b.totals.upsidePerYear).toBeGreaterThan(a.totals.upsidePerYear);
    expect(b.netValue3yWithUpside).toBeGreaterThan(b.netValue3y);
  });
});

describe("P&L, ROI, NPV, payback", () => {
  it("adds up", () => {
    const r = calculate(base);
    const [y0, y1, y2, y3] = r.pnl;
    expect(y0.netCashFlow).toBe(-200_000);
    expect(y1.hardSavings).toBeCloseTo(r.totals.hardPerYear * 0.625, 6);
    expect(y2.runningCost).toBe(40_000);
    expect(y3.cumulative).toBeCloseTo(r.netValue3y, 6);
    const cost = 200_000 + 3 * 40_000;
    const hard = y1.hardSavings + y2.hardSavings + y3.hardSavings;
    expect(r.roi3y!).toBeCloseTo((hard - cost) / cost, 9);
    const npv = -200_000 + y1.netCashFlow / 1.1 + y2.netCashFlow / 1.21 + y3.netCashFlow / 1.331;
    expect(r.npv).toBeCloseTo(npv, 6);
  });

  it("scenarios order low < base < high", () => {
    const lo = calculate({ ...base, scenario: "low" });
    const hi = calculate({ ...base, scenario: "high" });
    const mid = calculate(base);
    expect(lo.totals.peopleFreed).toBeLessThan(mid.totals.peopleFreed);
    expect(hi.totals.peopleFreed).toBeGreaterThan(mid.totals.peopleFreed);
  });

  it("empty inputs give zeros, not NaN", () => {
    const r = calculate({ ...base, inputs: {} });
    expect(Number.isNaN(r.netValue3y)).toBe(false);
    expect(r.rows.every((x) => x.basis === "missing")).toBe(true);
  });
});

describe("settings", () => {
  it("database values override defaults", () => {
    const st = resolveSettings([{ key: "cost_per_hour", value: "50" }, { key: "unknown", value: 1 }]);
    expect(st.cost_per_hour).toBe(50);
    expect(st.productive_hours).toBe(1800);
  });
});
