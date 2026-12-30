import { describe, expect, it } from "vitest";
import { makePass, readPass } from "./count-pass";
import { buildCount, readCount, type CountResult } from "./people-count";
import { departmentOf, normalTitle } from "./title-rules";

const dept = (t: string) => departmentOf(normalTitle(t));

describe("title rules", () => {
  it.each([
    ["Sr. Accountant", "dept_finance"],
    ["VP, Sales & Partnerships", "dept_sales"],
    ["Senior Software Engineer", "dept_engineering"],
    ["Talent Acquisition Executive", "dept_hr"],
    ["Customer Success Manager", "dept_customer_service"],
    ["Quantity Surveyor", "dept_estimating"],
    ["Associate General Counsel", "dept_legal"],
    ["Founder & CEO", "dept_management"],
    ["", "dept_other"],
  ])("%s", (title, want) => expect(dept(title)).toBe(want));
});

describe("people count", () => {
  const full: CountResult = {
    people: [
      ["Ana", "S", "Accountant"],
      ["Ana", "S", "accountant"],
      ["Raj", "K", "AI Engineer"],
      ["Lee", "", ""],
    ],
    total: 4,
    departments: { dept_it: 99 },
  };
  it("counts everyone sent, also two people who look the same, and adds up", () => {
    const { facts, raw } = buildCount(full, { dept_sales: 50 });
    expect(facts.dept_finance).toBe(2);
    expect(new Set(raw.people.map((p) => p[1])).size).toBe(4);
    expect(facts.dept_sales).toBe(0);
    expect(facts.dept_other).toBe(1);
    expect(Object.values(facts).reduce((a, b) => a + b, 0)).toBe(raw.people.length);
    expect(raw.people[0].slice(2)).toEqual(["accountant", "a", "Ana S.", "", "dept_finance", ""]);
  });
  it("uses department totals when only part of a large company was read", () => {
    const { facts } = buildCount({ ...full, total: 1000 }, { dept_sales: 50 });
    expect(facts.dept_it).toBe(99);
    expect(facts.dept_sales).toBe(50);
    expect(Object.values(facts).reduce((a, b) => a + b, 0)).toBe(1000);
  });
  it("still trusts the list when Apollo's total is a little higher", () => {
    const people = Array.from({ length: 98 }, (): [string, string, string] => ["Ana", "S", "Accountant"]);
    expect(buildCount({ people, total: 100, departments: {} }, {}).facts.dept_finance).toBe(98);
  });
  it("refuses anything that is not a count", () => {
    expect(readCount({ people: [] })).toBeNull();
    expect(readCount({ people: "x" })).toBeNull();
    expect(readCount({ people: [["A", "B", "C"]], departments: { bad: 1, dept_it: -5 } })?.departments).toEqual({
      dept_it: 0,
    });
  });
});

describe("count pass", () => {
  const id = "22222222-2222-4222-8222-222222222222";
  it("works once made, and not when changed, expired or signed with another key", () => {
    const pass = makePass(id, "k", 1_000);
    expect(readPass(pass, "k", 2_000)).toEqual({ companyId: id, madeAt: 1_000 });
    expect(readPass(pass.replace("2222", "3333"), "k", 2_000)).toBeNull();
    expect(readPass(pass, "other", 2_000)).toBeNull();
    expect(readPass(pass, "k", 1_000 + 46 * 60_000)).toBeNull();
    expect(readPass("", "k")).toBeNull();
  });
});
