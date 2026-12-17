import { describe, expect, it } from "vitest";
import { COUNTED_AREAS, DEFAULT_SETTINGS, calculate, costToday, deptRateKey, type Inputs } from "./calculator";
import { REGIONS, rateLabel, regionForCountry, regionForRate, regionHint } from "./regions";

const staff: Inputs = { total_employees: 980, dept_admin: 88, dept_finance: 29, dept_marketing: 20, dept_it: 12 };
const run = (cost_per_hour: number) =>
  calculate({
    inputs: staff,
    settings: { ...DEFAULT_SETTINGS, cost_per_hour },
    areas: COUNTED_AREAS,
    scenario: "base",
  });
const costNow = (r: ReturnType<typeof run>) =>
  r.rows.filter((x) => x.inPitch && x.kind === "hours").reduce((a, x) => a + costToday(x, r), 0);

describe("salary regions", () => {
  it("United States is the BLS default rate", () => {
    expect(regionForRate(DEFAULT_SETTINGS.cost_per_hour)?.key).toBe("us");
    expect(rateLabel(46.89)).toBe("United States: $46.89 an hour");
  });
  it("India scales cost today and AI savings by its rate, and nothing else changes", () => {
    const us = run(46.89);
    const india = run(REGIONS.find((r) => r.key === "in")!.rate);
    const k = 6 / 46.89;
    expect(costNow(india)).toBeCloseTo(costNow(us) * k, 6);
    expect(india.costSavings).toBeCloseTo(us.costSavings * k, 6);
    expect(india.hoursYear).toBe(us.hoursYear);
    expect(india.rows.map((x) => x.hoursSaved)).toEqual(us.rows.map((x) => x.hoursSaved));
    expect(rateLabel(6)).toBe("India: $6.00 an hour (estimate)");
  });
  it("a rate typed by hand is labelled as such", () => {
    expect(regionForRate(21.5)).toBeNull();
    expect(rateLabel(21.5)).toBe("$21.50 an hour (rate entered for this company)");
  });

  it("a team with its own region changes only that team's rows", () => {
    const us = run(46.89);
    const mixed = calculate({
      inputs: staff,
      settings: { ...DEFAULT_SETTINGS, [deptRateKey("dept_admin")]: 6 },
      areas: COUNTED_AREAS,
      scenario: "base",
    });
    expect(us.mixedRates).toBe(false);
    expect(mixed.mixedRates).toBe(true);
    mixed.rows.forEach((x, i) => {
      const u = us.rows[i];
      expect(x.hoursSaved).toBe(u.hoursSaved);
      if (x.dept === "dept_admin") {
        expect(x.rate).toBe(6);
        expect(x.savedPerYear).toBeCloseTo((u.savedPerYear * 6) / 46.89, 6);
        expect(costToday(x, mixed)).toBeCloseTo((costToday(u, us) * 6) / 46.89, 6);
      } else {
        expect(x.rate).toBe(46.89);
        expect(x.savedPerYear).toBe(u.savedPerYear);
      }
    });
    expect(mixed.costSavings).toBeLessThan(us.costSavings);
  });
  it("suggests a team's region from its people's countries", () => {
    expect(regionForCountry("India")?.key).toBe("in");
    expect(regionForCountry(" Germany ")?.key).toBe("weu");
    expect(regionForCountry("Atlantis")).toBeNull();
    expect(regionHint({ India: 34, "United States": 4, Atlantis: 9 })).toMatchObject({
      region: { key: "in" },
      inRegion: 34,
      known: 38,
    });
    expect(regionHint({ India: 2 })).toBeNull();
    expect(regionHint({ India: 3, "United States": 3 })).toBeNull();
    expect(regionHint(undefined)).toBeNull();
  });
});
