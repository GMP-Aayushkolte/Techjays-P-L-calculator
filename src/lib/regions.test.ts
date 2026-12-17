import { describe, expect, it } from "vitest";
import { COUNTED_AREAS, DEFAULT_SETTINGS, calculate, costToday, deptRateKey, type Inputs } from "./calculator";
import {
  MIN_TEAM_PEOPLE,
  REGIONS,
  blendRate,
  rateLabel,
  regionForCountry,
  regionForRate,
  withPeopleRates,
} from "./regions";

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
  it("blends each team's rate from where its employees work; the AE's choice wins", () => {
    expect(regionForCountry("India")?.key).toBe("in");
    expect(regionForCountry(" Germany ")?.key).toBe("weu");
    expect(regionForCountry("Atlantis")).toBeNull();
    const b = blendRate({ India: 30, "United States": 10, Atlantis: 5 })!;
    expect(b.known).toBe(40);
    expect(b.unknown).toBe(5);
    expect(b.rate).toBeCloseTo((30 * 6 + 10 * 46.89) / 40, 2);
    expect(blendRate({ India: 4 }, MIN_TEAM_PEOPLE)).toBeNull();

    const mix = {
      countries: { dept_admin: { India: 30, "United States": 10 }, dept_it: { India: 2 } },
      companyCountries: {},
    };
    const auto = withPeopleRates(DEFAULT_SETTINGS, {}, mix);
    const r = calculate({ inputs: staff, settings: auto, areas: COUNTED_AREAS, scenario: "base" });
    const admin = r.rows.find((x) => x.dept === "dept_admin")!;
    const it = r.rows.find((x) => x.dept === "dept_it")!;
    expect(admin.rateFrom).toBe("people");
    expect(admin.rate).toBeCloseTo(b.rate, 2);
    // IT has too few people with a country: it uses the company rate, blended from everyone (42 people).
    expect(r.rateFrom).toBe("people");
    expect(it.rate).toBe(r.costPerHour);
    expect(r.costPerHour).toBeCloseTo((32 * 6 + 10 * 46.89) / 42, 2);

    // The AE's choices win: a region for the company, "same as company" (-1) and a region for a team.
    const set = withPeopleRates(DEFAULT_SETTINGS, { cost_per_hour: 32, [deptRateKey("dept_admin")]: -1 }, mix);
    const r2 = calculate({ inputs: staff, settings: set, areas: COUNTED_AREAS, scenario: "base" });
    expect(r2.rateFrom).toBe("set");
    expect(r2.costPerHour).toBe(32);
    expect(r2.rows.find((x) => x.dept === "dept_admin")!.rate).toBe(32);

    // No country data: exactly the old figures.
    const none = calculate({
      inputs: staff,
      settings: withPeopleRates(DEFAULT_SETTINGS, {}, null),
      areas: COUNTED_AREAS,
      scenario: "base",
    });
    expect(none.costSavings).toBe(run(46.89).costSavings);
    expect(none.rateFrom).toBe("default");
  });
});
