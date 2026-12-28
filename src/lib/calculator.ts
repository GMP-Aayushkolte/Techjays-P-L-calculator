/*
  Techjays ValueSight calculator: pure functions, no I/O.
  Runs in the browser on every keystroke and on the server when a result is saved.

   • hours saved   = staff × work hours a year × time on the task × AI time cut
   • people        = hours saved ÷ work hours a year
   • saved a year  = people × cost per employee (cost per hour × work hours a year)
   • year-1 value  = saved a year × (12 − months to go live) ÷ 12
   • 3-year value  = year-1 value + 2 × saved a year
  Estimates and minutes from the call replace the assumptions for estimating (B1).

  Credibility cap, so a CXO never sees a number they would dismiss: one department can free at most
  cap_dept_share of its people (30%), across all its areas.
*/
import { DEPARTMENTS, STAFF_KEYS, type DeptKey } from "./fields";
import { fmt } from "./utils";

// ---------- Settings ---------------------------------------------------------

/** Values used when a key is missing from the calculator_settings table. */
export const DEFAULT_SETTINGS = {
  // Public facts (US Bureau of Labor Statistics; 40 hours × 52 weeks).
  cost_per_hour: 46.89,
  work_hours_year: 2080,
  // Techjays facts: time cut by AI per task type.
  cut_estimating: 0.7,
  cut_reporting: 0.8,
  cut_documents: 8 / 11, // (11 − 3) ÷ 11 = 72.7%
  // Assumptions, to replace with facts.
  cut_default: 0.4,
  // Retired: 1 = off. Only results saved while it was in use still carry a lower one (see RETIRED_SETTINGS).
  safety_cut: 1,
  months_to_live: 3,
  // Share of a department's time spent on each task (time on task).
  share_estimating: 0.6,
  share_proposals: 0.25,
  share_coordination: 0.3,
  share_invoicing: 0.35,
  share_reporting: 0.2,
  share_service_inbox: 0.4,
  share_hr_admin: 0.25,
  share_dispatch: 0.15,
  share_site_rollup: 0.05,
  share_engineering_docs: 0.2,
  share_it_helpdesk: 0.3,
  share_marketing_content: 0.3,
  share_contract_review: 0.3,
  share_exec_reporting: 0.1,
  // Credibility cap (see the header).
  cap_dept_share: 0.3,
} as const;

/** Where each setting comes from, for colouring: public fact, Techjays fact or assumption. */
export const SETTING_KIND: Record<SettingKey, "public" | "techjays" | "assumption"> = {
  cost_per_hour: "public",
  work_hours_year: "public",
  cut_estimating: "techjays",
  cut_reporting: "techjays",
  cut_documents: "techjays",
  cut_default: "assumption",
  safety_cut: "assumption",
  months_to_live: "techjays",
  share_estimating: "assumption",
  share_proposals: "assumption",
  share_coordination: "assumption",
  share_invoicing: "assumption",
  share_reporting: "assumption",
  share_service_inbox: "assumption",
  share_hr_admin: "assumption",
  share_dispatch: "assumption",
  share_site_rollup: "assumption",
  share_engineering_docs: "assumption",
  share_it_helpdesk: "assumption",
  share_marketing_content: "assumption",
  share_contract_review: "assumption",
  share_exec_reporting: "assumption",
  cap_dept_share: "assumption",
};

export type SettingKey = keyof typeof DEFAULT_SETTINGS;
/** Every setting, plus cost-per-hour rates by team (deptRateKey) and from where the employees work (peopleKey). */
export type Settings = Record<SettingKey, number> & {
  [rate: `rate:${string}` | `people:${string}`]: number | undefined;
};

/**
 * Settings no calculator uses any more: values still in the database are ignored. Results saved with one keep it,
 * so a link already shared shows the numbers it was shared with.
 */
export const RETIRED_SETTINGS: ReadonlySet<string> = new Set<SettingKey>(["safety_cut"]);

/** The defaults with the values from the calculator_settings table on top. Keys the app doesn't know are ignored. */
export function resolveSettings(rows: { key: string; value: number | string }[]): Settings {
  const s: Settings = { ...DEFAULT_SETTINGS };
  for (const r of rows) {
    if (r.key in s && !RETIRED_SETTINGS.has(r.key)) s[r.key as SettingKey] = Number(r.value);
  }
  return s;
}

// ---------- Areas of work ----------------------------------------------------

type CutKey = Extract<SettingKey, `cut_${string}`>;
type ShareKey = Extract<SettingKey, `share_${string}`>;

export interface Area {
  id: string;
  name: string;
  dept: DeptKey;
  /** The settings that hold the area's AI time cut and its share of the team's time. */
  cut: CutKey;
  share: ShareKey;
}

/** The areas every calculator counts. B2 (win-rate lift) was retired: a case is only ever cost saved by AI. */
export const AREAS: Area[] = [
  { id: "B1", name: "Estimate turnaround", dept: "dept_estimating", cut: "cut_estimating", share: "share_estimating" },
  { id: "B3", name: "Proposals and documents", dept: "dept_admin", cut: "cut_documents", share: "share_proposals" },
  { id: "B4", name: "Project coordination", dept: "dept_admin", cut: "cut_default", share: "share_coordination" },
  { id: "B5", name: "Invoicing and AP / AR", dept: "dept_finance", cut: "cut_default", share: "share_invoicing" },
  { id: "B6", name: "Management reporting", dept: "dept_finance", cut: "cut_reporting", share: "share_reporting" },
  {
    id: "B7",
    name: "Customer service inbox",
    dept: "dept_customer_service",
    cut: "cut_default",
    share: "share_service_inbox",
  },
  { id: "B8", name: "HR onboarding and admin", dept: "dept_hr", cut: "cut_default", share: "share_hr_admin" },
  {
    id: "B9",
    name: "Field dispatch and scheduling",
    dept: "dept_operations",
    cut: "cut_default",
    share: "share_dispatch",
  },
  { id: "B10", name: "Multi-site roll-up", dept: "dept_operations", cut: "cut_reporting", share: "share_site_rollup" },
  {
    id: "B11",
    name: "Engineering documents and specs",
    dept: "dept_engineering",
    cut: "cut_default",
    share: "share_engineering_docs",
  },
  { id: "B12", name: "IT helpdesk tickets", dept: "dept_it", cut: "cut_default", share: "share_it_helpdesk" },
  {
    id: "B13",
    name: "Marketing content",
    dept: "dept_marketing",
    cut: "cut_documents",
    share: "share_marketing_content",
  },
  {
    id: "B14",
    name: "Contract and compliance review",
    dept: "dept_legal",
    cut: "cut_default",
    share: "share_contract_review",
  },
  {
    id: "B15",
    name: "Executive reporting",
    dept: "dept_management",
    cut: "cut_reporting",
    share: "share_exec_reporting",
  },
];

// ---------- Cost per hour ----------------------------------------------------

/** Override key for one department's cost per hour, when its staff work somewhere else than the rest. */
export function deptRateKey(dept: DeptKey): `rate:${DeptKey}` {
  return `rate:${dept}`;
}

/** True for a valid per-department rate key. */
export function isDeptRateKey(key: string): boolean {
  return DEPARTMENTS.some((d) => deptRateKey(d.key) === key);
}

/** Where a cost per hour came from: the default (BLS), where the employees work, or set by the AE. */
export type RateFrom = "default" | "people" | "set";

/**
 * Rates worked out from where the employees work are kept apart from the AE's own, as "people:<key>", so the
 * AE's choice always wins and a rate can say where it came from.
 */
export function peopleKey<K extends string>(key: K): `people:${K}` {
  return `people:${key}`;
}

const has = (v: number | null | undefined): v is number => typeof v === "number" && Number.isFinite(v);

/** The company's cost per hour: the AE's rate, else where the employees work, else the default. */
function companyRate(settings: Settings): { rate: number; from: RateFrom } {
  const people = settings[peopleKey("cost_per_hour")];
  if (has(people) && people >= 0) return { rate: people, from: "people" };
  const set = Math.abs(settings.cost_per_hour - DEFAULT_SETTINGS.cost_per_hour) >= 0.005;
  return { rate: settings.cost_per_hour, from: set ? "set" : "default" };
}

/**
 * The cost per hour a department uses: the AE's rate for the team (-1 = same as the company), else where the
 * team's employees work, else the company rate.
 */
function deptRate(settings: Settings, dept: DeptKey): { rate: number; from: RateFrom } {
  const company = companyRate(settings);
  const own = settings[deptRateKey(dept)];
  if (has(own)) return own < 0 ? company : { rate: own, from: "set" };
  const people = settings[peopleKey(deptRateKey(dept))];
  if (has(people) && people >= 0) return { rate: people, from: "people" };
  return company;
}

// ---------- Inputs and outputs -------------------------------------------

/** Current values of calculator_inputs, keyed by field_key. null = empty. */
export type Inputs = Record<string, number | null | undefined>;

// ---------- Staff alignment ----------------------------------------------------

export interface StaffAlignment {
  /** Staff the calculator uses, per department key (null = no count). */
  values: Record<string, number | null>;
  /** People found across all departments, before alignment. */
  found: number;
  /** Total employees the counts are aligned to (null when unknown). */
  total: number | null;
  /** True when looked-up counts were scaled down to fit total employees. */
  scaled: boolean;
  /** The AE's own counts alone add up to more than total employees. */
  manualOver: boolean;
}

/**
 * The parts never add up to more than the whole. People lists include former staff and contractors,
 * so the departments found can exceed the company's headcount. When they do, the looked-up counts are
 * scaled down in proportion (whole people, largest remainder) so all departments, "Other" included,
 * add up to total employees exactly. Counts the AE typed in are kept as they are.
 */
export function alignStaff(inputs: Inputs, origins?: Record<string, string | null | undefined>): StaffAlignment {
  const values: Record<string, number | null> = {};
  for (const k of STAFF_KEYS) values[k] = has(inputs[k]) ? Math.max(0, inputs[k] as number) : null;
  const found = STAFF_KEYS.reduce((a, k) => a + (values[k] ?? 0), 0);
  const total =
    has(inputs.total_employees) && (inputs.total_employees as number) > 0 ? (inputs.total_employees as number) : null;
  const manual = (k: string) => origins?.[k] === "manual";
  const manualSum = STAFF_KEYS.filter(manual).reduce((a, k) => a + (values[k] ?? 0), 0);
  const result: StaffAlignment = {
    values,
    found,
    total,
    scaled: false,
    manualOver: total != null && manualSum > total,
  };
  if (total == null || found <= total) return result;

  const auto = STAFF_KEYS.filter((k) => !manual(k) && (values[k] ?? 0) > 0);
  const autoSum = auto.reduce((a, k) => a + (values[k] as number), 0);
  const target = Math.max(0, Math.round(total) - manualSum);
  if (autoSum <= 0 || autoSum <= target) return result;
  const exact = auto.map((k) => ({ k, v: ((values[k] as number) * target) / autoSum }));
  const out = exact.map((e) => ({ ...e, i: Math.floor(e.v) }));
  let left = target - out.reduce((a, e) => a + e.i, 0);
  [...out]
    .sort((a, b) => b.v - Math.floor(b.v) - (a.v - Math.floor(a.v)))
    .forEach((e) => {
      if (left > 0) {
        e.i += 1;
        left -= 1;
      }
    });
  const aligned = { ...values };
  out.forEach((e) => (aligned[e.k] = e.i));
  return { ...result, values: aligned, scaled: true };
}

// ---------- Calculation ------------------------------------------------------

interface CalcParams {
  inputs: Inputs;
  /** Where each input came from ("manual" = typed by the AE), so staff alignment keeps the AE's numbers. */
  origins?: Record<string, string | null | undefined>;
  settings: Settings;
}

export interface OutputRow extends Area {
  /** "discovery" when the AE's call numbers replaced assumptions; "missing" when there is nothing to count. */
  basis: "discovery" | "assumption" | "missing";
  staff: number;
  /** True when the department has a count, even 0; false when no count exists yet. */
  staffKnown: boolean;
  /** Employer cost per hour for this row's team, and where it came from. */
  rate: number;
  rateFrom: RateFrom;
  /** Time cut by AI, and the share of the team's time spent on the task. */
  timeCut: number;
  timeShare: number;
  /** From the call, used instead of staff × share. */
  estimates: number | null;
  minutes: number | null;
  /** Before the cap. */
  hoursSaved: number;
  people: number;
  savedPerYear: number;
  /** Saved a year after the cap: what this row adds to the total. */
  counted: number;
  /** Multiplier the cap applied to this row (1 = not capped). */
  capFactor: number;
}

interface CapNote {
  /** What the cap did, in plain words. */
  text: string;
  before: number;
  after: number;
}

export interface CalcResult {
  /** Stored with every saved result, so later versions can tell them apart (see saved-case.ts). */
  version: 2;
  rows: OutputRow[];
  hoursYear: number;
  /** The company's cost per hour, and where it came from; a team can have its own (OutputRow.rate). */
  costPerHour: number;
  rateFrom: RateFrom;
  costPerEmployee: number;
  /** True when at least one team uses a rate other than costPerHour. */
  mixedRates: boolean;
  /** Share of the saved time counted: 1, or lower on results saved before the safety cut was retired. */
  safety: number;
  /** Saved a year, over every area, after the cap. */
  costSavings: number;
  monthsToLive: number;
  year1Value: number;
  /** Year-1 value + two full years. */
  threeYearValue: number;
  /** For the AE only: where the cap lowered a value, and what a CFO would question. */
  caps: CapNote[];
  flags: string[];
  /** Staff per department as used, aligned to total employees (see alignStaff). */
  staff: StaffAlignment;
}

export function calculate({ inputs: given, origins, settings: s }: CalcParams): CalcResult {
  // Every row, cap and total below uses the aligned staff counts.
  const staff = alignStaff(given, origins);
  const inputs: Inputs = { ...given, ...staff.values };
  const hoursYear = s.work_hours_year;
  const safety = s.safety_cut;
  const company = companyRate(s);

  const rows = AREAS.map((area): OutputRow => {
    const count = inputs[area.dept];
    const { rate, from } = deptRate(s, area.dept);
    const row: OutputRow = {
      ...area,
      basis: "missing",
      staff: has(count) ? count : 0,
      staffKnown: has(count),
      rate,
      rateFrom: from,
      timeCut: Math.min(1, s[area.cut]),
      timeShare: 0,
      estimates: null,
      minutes: null,
      hoursSaved: 0,
      people: 0,
      savedPerYear: 0,
      counted: 0,
      capFactor: 1,
    };
    const { estimates_per_year: estimates, minutes_per_estimate: minutes } = inputs;
    if (area.id === "B1" && has(estimates) && has(minutes))
      Object.assign(row, { basis: "discovery", estimates, minutes });
    else if (row.staff > 0) Object.assign(row, { basis: "assumption", timeShare: s[area.share] });

    row.hoursSaved = hoursOnTask(row, hoursYear) * row.timeCut * safety;
    row.people = hoursYear > 0 ? row.hoursSaved / hoursYear : 0;
    row.savedPerYear = row.people * (rate * hoursYear);
    row.counted = row.savedPerYear;
    return row;
  });

  const caps = DEPARTMENTS.flatMap(
    ({ key }) =>
      capTeam(
        rows.filter((r) => r.dept === key),
        s.cap_dept_share,
      ) ?? [],
  );
  const costSavings = rows.reduce((a, r) => a + r.counted, 0);
  const monthsToLive = Math.min(12, Math.max(0, s.months_to_live));
  const year1Value = (costSavings * (12 - monthsToLive)) / 12;
  return {
    version: 2,
    rows,
    hoursYear,
    costPerHour: company.rate,
    rateFrom: company.from,
    costPerEmployee: company.rate * hoursYear,
    mixedRates: rows.some((r) => Math.abs(r.rate - company.rate) >= 0.005),
    safety,
    costSavings,
    monthsToLive,
    year1Value,
    threeYearValue: year1Value + 2 * costSavings,
    caps,
    flags: staff.manualOver
      ? [
          `The staff counts entered by hand add up to more than the ${fmt.int(staff.total)} total employees. Check the department numbers or the total.`,
        ]
      : [],
    staff,
  };
}

/** Lowers a team's rows in place when together they would free more than `share` of its people. Null when they don't. */
function capTeam(rows: OutputRow[], share: number): CapNote | null {
  const live = rows.filter((r) => r.basis !== "missing");
  const staff = live[0]?.staff ?? 0;
  const people = live.reduce((a, r) => a + r.people, 0);
  const max = staff * share;
  // The margin ignores rounding: 14% + 16% of a team is 30%, not a hair over it.
  if (staff <= 0 || people <= max + 1e-9) return null;

  const before = live.reduce((a, r) => a + r.counted, 0);
  for (const r of live) {
    r.capFactor = max / people;
    r.counted *= r.capFactor;
  }
  return {
    text: `${live.map((r) => r.id).join(" + ")} would free ${people.toFixed(1)} of ${fmt.int(staff)} people; counted at most ${Math.round(share * 100)}% (${max.toFixed(1)} people).`,
    before,
    after: before * (max / people),
  };
}

/** Hours a year a team spends on the task today, before AI: the call's estimates × minutes, or staff × time share. */
function hoursOnTask(row: OutputRow, hoursYear: number): number {
  return row.basis === "discovery"
    ? ((row.estimates ?? 0) * (row.minutes ?? 0)) / 60
    : row.staff * row.timeShare * hoursYear;
}

/** The hours a year behind costToday (0 for an area with no staff). */
export function hoursToday(row: OutputRow, { hoursYear }: Pick<CalcResult, "hoursYear">): number {
  return hoursOnTask(row, hoursYear);
}

/** What that time costs the company today, before AI, at the row's team rate (0 for an area with no staff). */
export function costToday(row: OutputRow, { hoursYear }: Pick<CalcResult, "hoursYear">): number {
  return hoursOnTask(row, hoursYear) * row.rate;
}
