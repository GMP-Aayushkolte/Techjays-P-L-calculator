/*
  TechJays ROI calculator: pure functions, no I/O.
  Runs in the browser on every keystroke and on the server when a result is saved.

  Follows the reference "how the ROI is calculated" sheet:
   • hours saved   = staff × work hours a year × time on the task × AI time cut × safety cut
   • people        = hours saved ÷ work hours a year
   • saved a year  = people × cost per employee (cost per hour × work hours a year)
   • new revenue   = sales people × sales per person × share won by bidding × win-rate lift × safety cut
   • profit        = new revenue × profit margin
   • annual value  = cost savings + profit on new revenue
   • year-1 value  = annual value × (12 − months to go live) ÷ 12
   Full cost (what a CFO counts):
   • one-time cost = TechJays price + the prospect's team time (internal hours × cost per hour)
   • running cost  = price × running_cost_pct a year (licence, support, hosting), from go-live
   • year-1 cost   = one-time cost + running cost × months live ÷ 12
   • year-1 profit = year-1 value − year-1 cost;  net ROI = year-1 profit ÷ year-1 cost
   • payback       = months to go live + one-time cost ÷ (value per month − running cost per month)
   3-year view: years 2 and 3 count the full annual value and the full running cost.
  Discovery inputs from the call replace the matching assumptions.

  Credibility caps, so a CXO never sees a number they would dismiss:
   • one department can free at most cap_dept_share of its people (30%), across all its areas
   • profit on new revenue counts at most cap_upside_ratio × cost savings (1×): the case rests on savings
   • a year-1 ROI above roi_flag (20×) is flagged for the AE to check with call inputs or the price
  calculateRange() gives the conservative (low AI cuts, savings only), expected and upside cases.
*/
import { DEPARTMENTS, type DeptKey, type PitchKey, type Scenario } from "./fields";

// ---------- Settings ---------------------------------------------------------

/**
 * Values used when a key is missing from calculator_settings.
 * The first 13 match supabase-full-setup.sql. The share_* and scenario_* keys
 * are added by supabase/extra-settings.sql so admins can edit them; until then
 * these defaults apply and are shown as assumptions.
 */
export const DEFAULT_SETTINGS = {
  // Public facts (US Bureau of Labor Statistics; 40 hours × 52 weeks).
  cost_per_hour: 46.89,
  work_hours_year: 2080,
  // TechJays facts: time cut by AI per task type.
  cut_estimating: 0.7,
  cut_win_rate: 0.27,
  cut_reporting: 0.8,
  cut_documents: 8 / 11, // (11 − 3) ÷ 11 = 72.7%
  // Assumptions, to replace with facts.
  cut_default: 0.4,
  safety_cut: 0.6,
  months_to_live: 3,
  bookings_per_rep: 1_200_000,
  bid_share: 0.5,
  gross_margin: 0.3,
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
  // Multiplier on every AI time cut for the low and high scenarios (base = 1).
  scenario_low: 0.75,
  scenario_high: 1.15,
  // Credibility caps (see the header).
  cap_dept_share: 0.3,
  cap_upside_ratio: 1,
  roi_flag: 20,
  // Full cost: yearly running cost as a share of the price, and the prospect's team time to set it up.
  running_cost_pct: 0.2,
  internal_hours: 200,
  // Suggested price: price_base for a company of price_base_employees, growing with the square root
  // of headcount (10× the staff → about 3.2× the price), so large enterprises get a price that fits.
  price_base: 200_000,
  price_base_employees: 1000,
  price_size_exponent: 0.5,
  // No longer used by the maths; kept so older saved settings still load.
  productive_hours: 1800,
  cost_per_hire: 5475,
  discount_rate: 0.1,
} as const;

/** Where each setting comes from, for colouring: public fact, TechJays fact or assumption. */
export const SETTING_KIND: Record<SettingKey, "public" | "techjays" | "assumption"> = {
  cost_per_hour: "public",
  work_hours_year: "public",
  cut_estimating: "techjays",
  cut_win_rate: "techjays",
  cut_reporting: "techjays",
  cut_documents: "techjays",
  cut_default: "assumption",
  safety_cut: "assumption",
  months_to_live: "techjays",
  bookings_per_rep: "assumption",
  bid_share: "assumption",
  gross_margin: "assumption",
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
  scenario_low: "assumption",
  scenario_high: "assumption",
  cap_dept_share: "assumption",
  cap_upside_ratio: "assumption",
  roi_flag: "assumption",
  productive_hours: "assumption",
  cost_per_hire: "assumption",
  running_cost_pct: "assumption",
  internal_hours: "assumption",
  price_base: "assumption",
  price_base_employees: "assumption",
  price_size_exponent: "assumption",
  discount_rate: "assumption",
};

export type SettingKey = keyof typeof DEFAULT_SETTINGS;
export type Settings = Record<SettingKey, number>;

export function resolveSettings(rows: { key: string; value: number | string }[]): Settings {
  const s: Settings = { ...DEFAULT_SETTINGS };
  for (const r of rows) {
    if (r.key in s) s[r.key as SettingKey] = Number(r.value);
  }
  return s;
}

// ---------- Use cases (B1–B15) ---------------------------------------------

type CutKey = "cut_estimating" | "cut_reporting" | "cut_documents" | "cut_default";
type ShareKey = Extract<SettingKey, `share_${string}`>;

export interface UseCase {
  id: string;
  name: string;
  dept: DeptKey;
  pitches: PitchKey[];
  /** Hours-saving rows: the cut and time-on-task share that apply. */
  cut?: CutKey;
  share?: ShareKey;
  /** Revenue-upside row (win rate), counted separately from hard savings. */
  upside?: true;
}

export const USE_CASES: UseCase[] = [
  { id: "B1", name: "Estimate turnaround", dept: "dept_estimating", cut: "cut_estimating", share: "share_estimating", pitches: ["C1", "C3"] },
  { id: "B2", name: "Win-rate lift", dept: "dept_sales", upside: true, pitches: ["C1"] },
  { id: "B3", name: "Proposals and documents", dept: "dept_admin", cut: "cut_documents", share: "share_proposals", pitches: ["C1", "C3"] },
  { id: "B4", name: "Project coordination", dept: "dept_admin", cut: "cut_default", share: "share_coordination", pitches: ["C2", "C4"] },
  { id: "B5", name: "Invoicing and AP / AR", dept: "dept_finance", cut: "cut_default", share: "share_invoicing", pitches: ["C2"] },
  { id: "B6", name: "Management reporting", dept: "dept_finance", cut: "cut_reporting", share: "share_reporting", pitches: ["C2", "C4"] },
  { id: "B7", name: "Customer service inbox", dept: "dept_customer_service", cut: "cut_default", share: "share_service_inbox", pitches: ["C2", "C3"] },
  { id: "B8", name: "HR onboarding and admin", dept: "dept_hr", cut: "cut_default", share: "share_hr_admin", pitches: ["C2", "C3"] },
  { id: "B9", name: "Field dispatch and scheduling", dept: "dept_operations", cut: "cut_default", share: "share_dispatch", pitches: ["C3", "C4"] },
  { id: "B10", name: "Multi-site roll-up", dept: "dept_operations", cut: "cut_reporting", share: "share_site_rollup", pitches: ["C4"] },
  { id: "B11", name: "Engineering documents and specs", dept: "dept_engineering", cut: "cut_default", share: "share_engineering_docs", pitches: ["C3"] },
  { id: "B12", name: "IT helpdesk tickets", dept: "dept_it", cut: "cut_default", share: "share_it_helpdesk", pitches: ["C2"] },
  { id: "B13", name: "Marketing content", dept: "dept_marketing", cut: "cut_documents", share: "share_marketing_content", pitches: ["C1"] },
  { id: "B14", name: "Contract and compliance review", dept: "dept_legal", cut: "cut_default", share: "share_contract_review", pitches: ["C2"] },
  { id: "B15", name: "Executive reporting", dept: "dept_management", cut: "cut_reporting", share: "share_exec_reporting", pitches: ["C4"] },
];

/** Every area: the calculator always counts all of them. */
export const ALL_AREAS = USE_CASES.map((u) => u.id);
/**
 * The areas every calculator counts: the hours-saving areas. The win-rate area (B2) stays defined but is
 * not counted, so the value of every case is cost saved by AI, the number the calculator shows.
 */
export const COUNTED_AREAS = USE_CASES.filter((u) => !u.upside).map((u) => u.id);

/** Hours a year a team spends on the task today, before AI: staff × time share, or the AE's estimates × minutes. */
export function hoursOnTask(row: OutputRow, hoursYear: number): number {
  return row.basis === "discovery" ? ((row.estimates ?? 0) * (row.minutes ?? 0)) / 60 : row.staff * row.share * hoursYear;
}

/** What that time costs the company today, before AI (0 for an area with no staff). */
export function costToday(row: OutputRow, r: { hoursYear: number; costPerHour: number }): number {
  return row.basis === "missing" ? 0 : hoursOnTask(row, r.hoursYear) * r.costPerHour;
}

/** Which output rows each department feeds ("used in" column). */
export function outputsForDept(dept: DeptKey): string[] {
  return USE_CASES.filter((u) => u.dept === dept).map((u) => u.id);
}

// ---------- Inputs and outputs -------------------------------------------

/** Current values of calculator_inputs, keyed by field_key. null = empty. */
export type Inputs = Record<string, number | null | undefined>;

// ---------- Staff alignment ----------------------------------------------------

/** Every staff count the lookup fills: the calculator's departments plus "Other". */
export const STAFF_KEYS: string[] = [...DEPARTMENTS.map((d) => d.key), "dept_other"];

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
  const total = has(inputs.total_employees) && (inputs.total_employees as number) > 0 ? (inputs.total_employees as number) : null;
  const manual = (k: string) => origins?.[k] === "manual";
  const manualSum = STAFF_KEYS.filter(manual).reduce((a, k) => a + (values[k] ?? 0), 0);
  const result: StaffAlignment = { values, found, total, scaled: false, manualOver: total != null && manualSum > total };
  if (total == null || found <= total) return result;

  const auto = STAFF_KEYS.filter((k) => !manual(k) && (values[k] ?? 0) > 0);
  const autoSum = auto.reduce((a, k) => a + (values[k] as number), 0);
  const target = Math.max(0, Math.round(total) - manualSum);
  if (autoSum <= 0 || autoSum <= target) return result;
  const exact = auto.map((k) => ({ k, v: ((values[k] as number) * target) / autoSum }));
  const out = exact.map((e) => ({ ...e, i: Math.floor(e.v) }));
  let left = target - out.reduce((a, e) => a + e.i, 0);
  [...out].sort((a, b) => b.v - Math.floor(b.v) - (a.v - Math.floor(a.v))).forEach((e) => {
    if (left > 0) { e.i += 1; left -= 1; }
  });
  const aligned = { ...values };
  out.forEach((e) => (aligned[e.k] = e.i));
  return { ...result, values: aligned, scaled: true };
}

export interface CalcParams {
  inputs: Inputs;
  /** Where each input came from ("manual" = typed by the AE), so staff alignment keeps the AE's numbers. */
  origins?: Record<string, string | null | undefined>;
  settings: Settings;
  /** Use-case ids (B1–B15) the project covers. When missing, the old pitch's rows are used. */
  areas?: string[] | null;
  pitch?: PitchKey;
  scenario: Scenario;
  price: number;
}

/** The use-case ids a project counts: its chosen areas, else its pitch's rows, else all. */
export function selectedAreas(areas: string[] | null | undefined, pitch?: PitchKey): string[] {
  if (areas) return areas.filter((a) => USE_CASES.some((u) => u.id === a));
  if (pitch) return USE_CASES.filter((u) => u.pitches.includes(pitch)).map((u) => u.id);
  return USE_CASES.map((u) => u.id);
}

export interface OutputRow {
  id: string;
  name: string;
  dept: DeptKey;
  kind: "hours" | "revenue";
  inPitch: boolean;
  /** "discovery" when the AE's call numbers replaced assumptions; "missing" when there is nothing to count. */
  basis: "discovery" | "assumption" | "missing";
  staff: number;
  /** True when the department has a count, even 0; false when no count exists yet. */
  staffKnown: boolean;
  /** AI time cut after the scenario multiplier (hours rows) or win-rate lift (revenue row). */
  ai: number;
  safety: number;
  // Hours rows.
  share: number;
  hoursSaved: number;
  people: number;
  savedPerYear: number;
  // Revenue row.
  perPerson: number;
  bidShare: number;
  newRevenue: number;
  margin: number;
  profitPerYear: number;
  /** Value this row adds to the totals after the caps (saved a year, or profit a year). */
  counted: number;
  /** Multiplier a cap applied to this row (1 = not capped). */
  capFactor: number;
  // Discovery values used instead of assumptions.
  estimates: number | null;
  minutes: number | null;
  jobValue: number | null;
  winNow: number | null;
  winTarget: number | null;
}

export interface CalcResult {
  version: 2;
  rows: OutputRow[];
  hoursYear: number;
  costPerHour: number;
  costPerEmployee: number;
  safety: number;
  /** Multiplier the scenario put on every AI %, so an edited % can be stored unscaled. */
  scenarioFactor: number;
  costSavings: number;
  newRevenue: number;
  profitNewRevenue: number;
  annualValue: number;
  monthsToLive: number;
  year1Value: number;
  price: number;
  /** The prospect's own team time to set it up: internal hours × cost per hour. */
  internalHours: number;
  internalCost: number;
  /** Price + team time. */
  oneTimeCost: number;
  /** Licence, support and hosting for a full year: price × running_cost_pct. */
  runningCostYear: number;
  /** One-time cost + running cost for the months live in year 1. */
  year1Cost: number;
  /** Year-1 value − year-1 cost. */
  year1Profit: number;
  /** Year-1 profit ÷ year-1 cost. Null without a cost. */
  roiYear1: number | null;
  monthlyValue: number;
  /** Months to go live + months of net value that repay the one-time cost. Null if it never pays back. */
  paybackMonths: number | null;
  /** Years 1–3: value, cost, net and running total. */
  years: YearLine[];
  threeYearValue: number;
  threeYearCost: number;
  threeYearNet: number;
  /** 3-year net ÷ 3-year cost. */
  roi3y: number | null;
  /** Settings the ticked areas used, so the UI can tag the assumptions. */
  usedSettings: SettingKey[];
  /** Caps that lowered a value, in plain words. */
  caps: CapNote[];
  /** Warnings for the AE: the result would not survive a CFO's first question. */
  flags: string[];
  /** Price that fits the company's size (see suggestedPrice), or null with no headcount. */
  suggestedPrice: number | null;
  /** Employees the suggestion is based on. */
  employees: number | null;
  /** Staff per department as used, aligned to total employees (see alignStaff). */
  staff: StaffAlignment;
}

/**
 * A price that fits the company's size: price_base up to price_base_employees, then growing with
 * headcount ^ price_size_exponent. Rounded to $50k (to $100k from $1M). Null without a headcount.
 */
export function suggestedPrice(employees: number | null | undefined, s: Settings): number | null {
  if (employees == null || !Number.isFinite(employees) || employees <= 0) return null;
  const base = Math.max(0, s.price_base);
  const factor = Math.max(1, Math.pow(employees / Math.max(1, s.price_base_employees), Math.max(0, s.price_size_exponent)));
  const raw = base * factor;
  const step = raw >= 1e6 ? 100_000 : 50_000;
  return Math.max(step, Math.round(raw / step) * step);
}

export interface YearLine {
  year: 1 | 2 | 3;
  value: number;
  cost: number;
  net: number;
  cumulative: number;
}

export interface CapNote {
  key: "cap_dept_share" | "cap_upside_ratio";
  areas: string[];
  text: string;
  before: number;
  after: number;
}

const n = (v: number | null | undefined) => (typeof v === "number" && Number.isFinite(v) ? v : 0);
const has = (v: number | null | undefined): v is number => typeof v === "number" && Number.isFinite(v);

export function calculate(p: CalcParams): CalcResult {
  const { settings: s, price } = p;
  // Staff counts aligned to total employees: every row, cap and total below uses these.
  const staffAlign = alignStaff(p.inputs, p.origins);
  const inputs: Inputs = { ...p.inputs, ...staffAlign.values };
  const selected = new Set(selectedAreas(p.areas, p.pitch));
  const scen = p.scenario === "low" ? s.scenario_low : p.scenario === "high" ? s.scenario_high : 1;
  const used = new Set<SettingKey>(["cost_per_hour", "work_hours_year", "safety_cut", "months_to_live"]);
  if (p.scenario !== "base") used.add(p.scenario === "low" ? "scenario_low" : "scenario_high");

  const hoursYear = s.work_hours_year;
  const costPerEmployee = s.cost_per_hour * hoursYear;
  const safety = s.safety_cut;

  const estimates = has(inputs.estimates_per_year) ? inputs.estimates_per_year : null;
  const minutes = has(inputs.minutes_per_estimate) ? inputs.minutes_per_estimate : null;
  const jobValue = has(inputs.avg_job_value) ? inputs.avg_job_value : null;
  const winNow = has(inputs.win_rate_pct) ? inputs.win_rate_pct : null;
  const winTarget = has(inputs.target_win_rate_pct) ? inputs.target_win_rate_pct : null;

  const rows: OutputRow[] = USE_CASES.map((u) => {
    const staff = n(inputs[u.dept]);
    const on = selected.has(u.id);
    const note = (...keys: SettingKey[]) => on && keys.forEach((k) => used.add(k));
    const row: OutputRow = {
      id: u.id, name: u.name, dept: u.dept, kind: u.upside ? "revenue" : "hours", inPitch: on, basis: "assumption",
      staff, staffKnown: has(inputs[u.dept]), ai: 0, safety, share: 0, hoursSaved: 0, people: 0, savedPerYear: 0,
      perPerson: 0, bidShare: 0, newRevenue: 0, margin: s.gross_margin, profitPerYear: 0,
      counted: 0, capFactor: 1,
      estimates: null, minutes: null, jobValue: null, winNow: null, winTarget: null,
    };

    if (u.upside) {
      row.ai = Math.min(1, s.cut_win_rate * scen);
      if (estimates != null && jobValue != null && winNow != null) {
        // From the call: bids a year × job value × points of win rate gained.
        const now = winNow / 100;
        const target = winTarget != null ? winTarget / 100 : Math.min(1, now * (1 + row.ai * safety));
        if (winTarget == null) note("cut_win_rate");
        Object.assign(row, { basis: "discovery", estimates, jobValue, winNow, winTarget });
        row.newRevenue = estimates * jobValue * Math.max(0, target - now);
      } else if (staff > 0) {
        row.perPerson = s.bookings_per_rep;
        row.bidShare = s.bid_share;
        row.newRevenue = staff * s.bookings_per_rep * s.bid_share * row.ai * safety;
        note("bookings_per_rep", "bid_share", "cut_win_rate");
      } else row.basis = "missing";
      if (row.basis !== "missing") note("gross_margin");
      row.profitPerYear = row.newRevenue * s.gross_margin;
    } else {
      row.ai = Math.min(1, s[u.cut!] * scen);
      note(u.cut!);
      if (u.id === "B1" && estimates != null && minutes != null) {
        // From the call: real hours spent estimating replace staff × hours × share.
        Object.assign(row, { basis: "discovery", estimates, minutes });
        row.hoursSaved = ((estimates * minutes) / 60) * row.ai * safety;
      } else if (staff > 0) {
        row.share = s[u.share!];
        row.hoursSaved = staff * hoursYear * row.share * row.ai * safety;
        note(u.share!);
      } else row.basis = "missing";
      row.people = hoursYear > 0 ? row.hoursSaved / hoursYear : 0;
      row.savedPerYear = row.people * costPerEmployee;
    }
    return row;
  });

  const on = rows.filter((r) => r.inPitch);
  const caps: CapNote[] = [];
  const flags: string[] = [];
  for (const r of on) r.counted = r.kind === "hours" ? r.savedPerYear : r.profitPerYear;

  // Cap 1: one department frees at most cap_dept_share of its people.
  const depts = Array.from(new Set(on.filter((r) => r.kind === "hours").map((r) => r.dept)));
  for (const d of depts) {
    const staff = n(inputs[d]);
    const mine = on.filter((r) => r.kind === "hours" && r.dept === d && r.basis !== "missing");
    const people = mine.reduce((a, r) => a + r.people, 0);
    const max = staff * s.cap_dept_share;
    if (staff > 0 && people > max && people > 0) {
      const f = max / people;
      const before = mine.reduce((a, r) => a + r.counted, 0);
      mine.forEach((r) => { r.capFactor *= f; r.counted *= f; });
      used.add("cap_dept_share");
      caps.push({
        key: "cap_dept_share",
        areas: mine.map((r) => r.id),
        text: `${mine.map((r) => r.id).join(" + ")} would free ${people.toFixed(1)} of ${fmt0(staff)} people; counted at most ${Math.round(s.cap_dept_share * 100)}% (${max.toFixed(1)} people).`,
        before,
        after: before * f,
      });
    }
  }
  const costSavings = on.reduce((a, r) => a + (r.kind === "hours" ? r.counted : 0), 0);

  // Cap 2: profit on new revenue counts at most cap_upside_ratio × cost savings.
  const rev = on.filter((r) => r.kind === "revenue" && r.basis !== "missing");
  const rawProfit = rev.reduce((a, r) => a + r.profitPerYear, 0);
  const maxProfit = costSavings * s.cap_upside_ratio;
  if (rawProfit > 0 && costSavings > 0 && rawProfit > maxProfit) {
    const f = maxProfit / rawProfit;
    rev.forEach((r) => { r.capFactor *= f; r.counted *= f; });
    used.add("cap_upside_ratio");
    caps.push({
      key: "cap_upside_ratio",
      areas: rev.map((r) => r.id),
      text: `Profit on new revenue (${usdShort(rawProfit)}) is counted at most ${s.cap_upside_ratio}× the cost savings (${usdShort(maxProfit)}), so the case rests on savings.`,
      before: rawProfit,
      after: maxProfit,
    });
  } else if (rawProfit > 0 && costSavings === 0) {
    flags.push("All the value comes from new revenue. Add staff for the hours-saving areas so the case also shows cost savings.");
  }
  const newRevenue = on.reduce((a, r) => a + r.newRevenue * (r.kind === "revenue" ? r.capFactor : 0), 0);
  const profitNewRevenue = rev.reduce((a, r) => a + r.counted, 0);
  const annualValue = costSavings + profitNewRevenue;
  const monthsToLive = Math.min(12, Math.max(0, s.months_to_live));
  const year1Value = (annualValue * (12 - monthsToLive)) / 12;
  const monthsLive = 12 - monthsToLive;
  const internalHours = Math.max(0, s.internal_hours);
  const internalCost = internalHours * s.cost_per_hour;
  const oneTimeCost = price + internalCost;
  const runningCostYear = price * Math.max(0, s.running_cost_pct);
  const year1Cost = oneTimeCost + (runningCostYear * monthsLive) / 12;
  const year1Profit = year1Value - year1Cost;
  const monthlyValue = annualValue / 12;
  const monthlyNet = monthlyValue - runningCostYear / 12;
  const roiYear1 = year1Cost > 0 ? year1Profit / year1Cost : null;
  used.add("running_cost_pct");
  used.add("internal_hours");

  const years: YearLine[] = [];
  let cumulative = 0;
  for (const y of [1, 2, 3] as const) {
    const value = y === 1 ? year1Value : annualValue;
    const cost = y === 1 ? year1Cost : runningCostYear;
    cumulative += value - cost;
    years.push({ year: y, value, cost, net: value - cost, cumulative });
  }
  const threeYearValue = years.reduce((a, y) => a + y.value, 0);
  const threeYearCost = years.reduce((a, y) => a + y.cost, 0);
  const deptSum = STAFF_KEYS.reduce((a, k) => a + n(inputs[k]), 0);
  const employees = has(inputs.total_employees) ? inputs.total_employees : deptSum > 0 ? deptSum : null;
  if (staffAlign.manualOver) {
    flags.push(
      `The staff counts entered by hand add up to more than the ${fmt0(staffAlign.total!)} total employees. Check the department numbers or the total.`,
    );
  }
  const suggested = suggestedPrice(employees, s);
  if (suggested != null && price < suggested * 0.75) {
    used.add("price_base");
    flags.push(
      `The price (${usdShort(price)}) is low for a company of ${fmt0(employees!)} people; ${usdShort(suggested)} fits its size. A CXO compares the price with the size of the result: use the suggested price in step 3, or confirm the price with TechJays.`,
    );
  }
  if (roiYear1 != null && roiYear1 > s.roi_flag) {
    used.add("roi_flag");
    flags.push(
      `Year-1 ROI is ${roiYear1.toFixed(1)}×, above ${s.roi_flag}×. A CXO is likely to doubt it: enter the call numbers, check the staff counts, or check the price fits the company's size.`,
    );
  }

  return {
    version: 2,
    rows,
    hoursYear,
    costPerHour: s.cost_per_hour,
    costPerEmployee,
    safety,
    scenarioFactor: scen,
    costSavings,
    newRevenue,
    profitNewRevenue,
    annualValue,
    monthsToLive,
    year1Value,
    price,
    internalHours,
    internalCost,
    oneTimeCost,
    runningCostYear,
    year1Cost,
    year1Profit,
    roiYear1,
    monthlyValue,
    paybackMonths: monthlyNet > 0 ? monthsToLive + oneTimeCost / monthlyNet : null,
    years,
    threeYearValue,
    threeYearCost,
    threeYearNet: threeYearValue - threeYearCost,
    roi3y: threeYearCost > 0 ? (threeYearValue - threeYearCost) / threeYearCost : null,
    usedSettings: Array.from(used),
    caps,
    flags,
    suggestedPrice: suggested,
    employees,
    staff: staffAlign,
  };
}

const fmt0 = (v: number) => Math.round(v).toLocaleString("en-US");
function usdShort(v: number) {
  const a = Math.abs(v);
  if (a >= 1e9) return `$${(v / 1e9).toFixed(2)}B`;
  if (a >= 1e6) return `$${(v / 1e6).toFixed(2)}M`;
  if (a >= 1e3) return `$${Math.round(v / 1e3)}k`;
  return `$${Math.round(v)}`;
}

export interface CalcRange {
  /** Low AI cuts (scenario_low) and cost savings only: no new-revenue upside. */
  conservative: CalcResult;
  expected: CalcResult;
  /** High AI cuts (scenario_high), new revenue included. */
  upside: CalcResult;
}

/** The three cases a CXO sees side by side. */
export function calculateRange(p: Omit<CalcParams, "scenario">): CalcRange {
  const areas = selectedAreas(p.areas, p.pitch);
  return {
    conservative: calculate({ ...p, areas: areas.filter((a) => !USE_CASES.find((u) => u.id === a)?.upside), scenario: "low" }),
    expected: calculate({ ...p, areas, scenario: "base" }),
    upside: calculate({ ...p, areas, scenario: "high" }),
  };
}
