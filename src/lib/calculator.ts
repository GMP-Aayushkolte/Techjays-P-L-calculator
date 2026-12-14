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
   • year-1 profit = year-1 value − TechJays price;  net ROI = year-1 profit ÷ price
   • payback       = months to go live + price ÷ (annual value ÷ 12)
  Discovery inputs from the call replace the matching assumptions.
*/
import type { DeptKey, PitchKey, Scenario } from "./fields";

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
  // Multiplier on every AI time cut for the low and high scenarios (base = 1).
  scenario_low: 0.75,
  scenario_high: 1.15,
  // No longer used by the maths; kept so older saved settings still load.
  productive_hours: 1800,
  cost_per_hire: 5475,
  running_cost_pct: 0.2,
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
  scenario_low: "assumption",
  scenario_high: "assumption",
  productive_hours: "assumption",
  cost_per_hire: "assumption",
  running_cost_pct: "assumption",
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

// ---------- Use cases (B1–B10) ---------------------------------------------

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
];

/** Every area: the calculator always counts all of them. */
export const ALL_AREAS = USE_CASES.map((u) => u.id);

/** Which output rows each department feeds ("used in" column). */
export function outputsForDept(dept: DeptKey): string[] {
  return USE_CASES.filter((u) => u.dept === dept).map((u) => u.id);
}

// ---------- Inputs and outputs -------------------------------------------

/** Current values of calculator_inputs, keyed by field_key. null = empty. */
export type Inputs = Record<string, number | null | undefined>;

export interface CalcParams {
  inputs: Inputs;
  settings: Settings;
  /** Use-case ids (B1–B10) the project covers. When missing, the old pitch's rows are used. */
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
  year1Profit: number;
  /** Year-1 profit ÷ price. Null without a price. */
  roiYear1: number | null;
  monthlyValue: number;
  /** Months to go live + months of value that repay the price. Null with no value. */
  paybackMonths: number | null;
  /** Settings the ticked areas used, so the UI can tag the assumptions. */
  usedSettings: SettingKey[];
}

const n = (v: number | null | undefined) => (typeof v === "number" && Number.isFinite(v) ? v : 0);
const has = (v: number | null | undefined): v is number => typeof v === "number" && Number.isFinite(v);

export function calculate(p: CalcParams): CalcResult {
  const { inputs, settings: s, price } = p;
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
      staff, ai: 0, safety, share: 0, hoursSaved: 0, people: 0, savedPerYear: 0,
      perPerson: 0, bidShare: 0, newRevenue: 0, margin: s.gross_margin, profitPerYear: 0,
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
  const costSavings = on.reduce((a, r) => a + r.savedPerYear, 0);
  const newRevenue = on.reduce((a, r) => a + r.newRevenue, 0);
  const profitNewRevenue = on.reduce((a, r) => a + r.profitPerYear, 0);
  const annualValue = costSavings + profitNewRevenue;
  const monthsToLive = Math.min(12, Math.max(0, s.months_to_live));
  const year1Value = (annualValue * (12 - monthsToLive)) / 12;
  const year1Profit = year1Value - price;
  const monthlyValue = annualValue / 12;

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
    year1Profit,
    roiYear1: price > 0 ? year1Profit / price : null,
    monthlyValue,
    paybackMonths: monthlyValue > 0 ? monthsToLive + price / monthlyValue : null,
    usedSettings: Array.from(used),
  };
}
