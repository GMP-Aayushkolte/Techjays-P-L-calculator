/*
  TechJays ROI / P&L calculator: pure functions, no I/O.
  Runs in the browser on every keystroke and on the server when a result is saved.

  ┌─────────────────────────────────────────────────────────────────────────┐
  │ CHECK AGAINST reference-calculator.html                                 │
  │ The reference calculator was not available when this was written. The   │
  │ rules below come from the product brief:                                │
  │  • hard savings only from hires avoided = min(people freed,             │
  │    staff × 12-month growth)                                             │
  │  • 1,800 productive hours, $46.89 cost per hour worked (settings)       │
  │  • year 1 = 62.5% of a full year (3 months build, 3 at 50%, 6 at full)  │
  │  • running cost = % of price per year; 3-year ROI; NPV; payback by month │
  │  • discovery inputs replace time-on-task share, bookings per rep and    │
  │    bid share                                                            │
  │ Use-case rows B1–B10, their pitch membership and the time-on-task       │
  │ shares are our reading of the brief: compare them line by line with the │
  │ reference and adjust USE_CASES / DEFAULT_SETTINGS if they differ.       │
  └─────────────────────────────────────────────────────────────────────────┘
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
  cost_per_hour: 46.89,
  productive_hours: 1800,
  cost_per_hire: 5475,
  cut_estimating: 0.7,
  cut_win_rate: 0.27,
  cut_reporting: 0.8,
  cut_documents: 0.727,
  cut_default: 0.4,
  bookings_per_rep: 1_200_000,
  bid_share: 0.5,
  gross_margin: 0.3,
  running_cost_pct: 0.2,
  discount_rate: 0.1,
  // Share of a department's time spent on each task (time-on-task).
  share_estimating: 0.6,
  share_proposals: 0.15,
  share_coordination: 0.3,
  share_invoicing: 0.35,
  share_reporting: 0.2,
  share_service_inbox: 0.4,
  share_hr_admin: 0.25,
  share_dispatch: 0.15,
  share_site_rollup: 0.05,
  // Multiplier on every cut for the low and high scenarios (base = 1).
  scenario_low: 0.75,
  scenario_high: 1.15,
} as const;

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
  { id: "B3", name: "Proposals and documents", dept: "dept_sales", cut: "cut_documents", share: "share_proposals", pitches: ["C1", "C3"] },
  { id: "B4", name: "Project coordination", dept: "dept_admin", cut: "cut_default", share: "share_coordination", pitches: ["C2", "C4"] },
  { id: "B5", name: "Invoicing and AP / AR", dept: "dept_finance", cut: "cut_default", share: "share_invoicing", pitches: ["C2"] },
  { id: "B6", name: "Management reporting", dept: "dept_finance", cut: "cut_reporting", share: "share_reporting", pitches: ["C2", "C4"] },
  { id: "B7", name: "Customer service inbox", dept: "dept_customer_service", cut: "cut_default", share: "share_service_inbox", pitches: ["C2", "C3"] },
  { id: "B8", name: "HR onboarding and admin", dept: "dept_hr", cut: "cut_default", share: "share_hr_admin", pitches: ["C2", "C3"] },
  { id: "B9", name: "Field dispatch and scheduling", dept: "dept_operations", cut: "cut_default", share: "share_dispatch", pitches: ["C3", "C4"] },
  { id: "B10", name: "Multi-site roll-up", dept: "dept_operations", cut: "cut_reporting", share: "share_site_rollup", pitches: ["C4"] },
];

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
  inPitch: boolean;
  hoursFreed: number;
  peopleFreed: number;
  hiresPlanned: number;
  hiresAvoided: number;
  hardPerYear: number;
  upsidePerYear: number;
  /** Which inputs drove the row: "discovery" when the AE's numbers replaced assumptions. */
  basis: "discovery" | "assumption" | "missing";
}

export interface PnlYear {
  year: 0 | 1 | 2 | 3;
  hardSavings: number;
  price: number;
  runningCost: number;
  netCashFlow: number;
  cumulative: number;
  revenueUpside: number;
  netWithUpside: number;
}

export interface CalcResult {
  rows: OutputRow[];
  pnl: PnlYear[];
  totals: {
    hoursFreed: number;
    peopleFreed: number;
    hiresPlanned: number;
    hiresAvoided: number;
    hardPerYear: number;
    upsidePerYear: number;
  };
  /** Headline: 3-year net value from hard savings only (sum of net cash flow, years 0–3). */
  netValue3y: number;
  netValue3yWithUpside: number;
  roi3y: number | null;
  paybackMonths: number | null;
  ebitdaYear1: number;
  npv: number;
  /** People freed beyond hires avoided: real capacity, deliberately not counted as savings. */
  capacityNotCounted: { people: number; value: number };
  /** Settings the result leaned on, so the UI can tag them as assumptions. */
  usedAssumptions: SettingKey[];
}

/** Share of a full year's savings realised in year 1: 3 months build, 3 at 50%, 6 at full. */
export const YEAR1_RAMP = (3 * 0 + 3 * 0.5 + 6 * 1) / 12; // 0.625

/** Savings ramp for month m (1-based) after signing. */
export function rampForMonth(m: number): number {
  if (m <= 3) return 0;
  if (m <= 6) return 0.5;
  return 1;
}

const n = (v: number | null | undefined) => (typeof v === "number" && Number.isFinite(v) ? v : 0);
const has = (v: number | null | undefined) => typeof v === "number" && Number.isFinite(v);

export function calculate(p: CalcParams): CalcResult {
  const { inputs, settings: s, price } = p;
  const selected = new Set(selectedAreas(p.areas, p.pitch));
  const scen = p.scenario === "low" ? s.scenario_low : p.scenario === "high" ? s.scenario_high : 1;
  const used = new Set<SettingKey>(["productive_hours", "cost_per_hour", "running_cost_pct", "discount_rate"]);
  if (p.scenario !== "base") used.add(p.scenario === "low" ? "scenario_low" : "scenario_high");

  const growth = n(inputs.growth_12m_pct) / 100;
  const hourValue = s.productive_hours * s.cost_per_hour; // cost of one person-year of work

  // Discovery inputs that replace assumptions.
  const estimates = inputs.estimates_per_year;
  const minutes = inputs.minutes_per_estimate;
  const hasEstimating = has(estimates) && has(minutes);
  const winNow = inputs.win_rate_pct;
  const winTarget = inputs.target_win_rate_pct;
  const jobValue = inputs.avg_job_value;

  // 1) Hours freed per use case.
  const raw = USE_CASES.map((u) => {
    const staff = n(inputs[u.dept]);
    // Only rows in the selected pitch affect the result, so only they list assumptions.
    const inPitchRow = selected.has(u.id);
    const note = (...keys: SettingKey[]) => inPitchRow && keys.forEach((k) => used.add(k));
    let hoursFreed = 0;
    let upsidePerYear = 0;
    let basis: OutputRow["basis"] = "assumption";

    if (u.upside) {
      // B2: extra gross profit from winning more of the work already bid on.
      if (has(estimates) && has(jobValue) && has(winNow)) {
        const now = n(winNow) / 100;
        const target = has(winTarget) ? n(winTarget) / 100 : Math.min(1, now * (1 + s.cut_win_rate * scen));
        if (!has(winTarget)) note("cut_win_rate");
        const lift = Math.max(0, target - now);
        upsidePerYear = n(estimates) * n(jobValue) * lift * s.gross_margin;
        basis = "discovery";
      } else if (staff > 0) {
        // No discovery yet: bookings per rep × share won through bids × win-rate lift.
        upsidePerYear = staff * s.bookings_per_rep * s.bid_share * s.cut_win_rate * scen * s.gross_margin;
        note("bookings_per_rep", "bid_share", "cut_win_rate");
      } else {
        basis = "missing";
      }
      if (basis !== "missing") note("gross_margin");
    } else {
      const cut = Math.min(1, s[u.cut!] * scen);
      note(u.cut!);
      if (u.id === "B1" && hasEstimating) {
        // Real time on task replaces staff × hours × share.
        hoursFreed = ((n(estimates) * n(minutes)) / 60) * cut;
        basis = "discovery";
      } else if (staff > 0) {
        hoursFreed = staff * s.productive_hours * s[u.share!] * cut;
        note(u.share!);
      } else {
        basis = "missing";
      }
    }
    return { u, hoursFreed, peopleFreed: hoursFreed / s.productive_hours, upsidePerYear, basis };
  });

  // 2) Hires avoided, per department: never more than the hires growth would need.
  //    Only rows in the selected pitch count toward savings.
  const rows: OutputRow[] = raw.map((r) => ({
    id: r.u.id,
    name: r.u.name,
    dept: r.u.dept,
    inPitch: selected.has(r.u.id),
    hoursFreed: r.hoursFreed,
    peopleFreed: r.peopleFreed,
    hiresPlanned: 0,
    hiresAvoided: 0,
    hardPerYear: 0,
    upsidePerYear: r.upsidePerYear,
    basis: r.basis,
  }));

  const depts = Array.from(new Set(rows.map((r) => r.dept)));
  for (const d of depts) {
    const dRows = rows.filter((r) => r.dept === d);
    const planned = n(inputs[d]) * growth;
    const freedInPitch = dRows.filter((r) => r.inPitch).reduce((a, r) => a + r.peopleFreed, 0);
    const avoided = Math.min(freedInPitch, planned);
    for (const r of dRows) {
      r.hiresPlanned = planned; // department-level figure, shown on each of its rows
      if (r.inPitch && freedInPitch > 0) {
        r.hiresAvoided = avoided * (r.peopleFreed / freedInPitch);
        r.hardPerYear = r.hiresAvoided * (hourValue + s.cost_per_hire);
      }
    }
  }
  used.add("cost_per_hire");

  const inPitch = rows.filter((r) => r.inPitch);
  const sum = (k: keyof OutputRow, list = inPitch) => list.reduce((a, r) => a + (r[k] as number), 0);
  // Hires planned in the departments the pitch touches (each department counted once).
  const pitchDepts = Array.from(new Set(inPitch.map((r) => r.dept)));
  const deptPlanned = pitchDepts.reduce((a, d) => a + n(inputs[d]) * growth, 0);

  const totals = {
    hoursFreed: sum("hoursFreed"),
    peopleFreed: sum("peopleFreed"),
    hiresPlanned: deptPlanned,
    hiresAvoided: sum("hiresAvoided"),
    hardPerYear: sum("hardPerYear"),
    upsidePerYear: sum("upsidePerYear"),
  };

  // 3) Three-year P&L.
  const running = price * s.running_cost_pct;
  const ramp = [0, YEAR1_RAMP, 1, 1];
  let cum = 0;
  let cumUp = 0;
  const pnl: PnlYear[] = ([0, 1, 2, 3] as const).map((year) => {
    const hard = totals.hardPerYear * ramp[year];
    const up = totals.upsidePerYear * ramp[year];
    const pr = year === 0 ? price : 0;
    const run = year === 0 ? 0 : running;
    const net = hard - pr - run;
    cum += net;
    cumUp += net + up;
    return { year, hardSavings: hard, price: pr, runningCost: run, netCashFlow: net, cumulative: cum, revenueUpside: up, netWithUpside: net + up };
  });

  const totalCost = price + running * 3;
  const totalHard = pnl.reduce((a, y) => a + y.hardSavings, 0);
  const roi3y = totalCost > 0 ? (totalHard - totalCost) / totalCost : null;
  const npv = pnl.reduce((a, y) => a + y.netCashFlow / Math.pow(1 + s.discount_rate, y.year), 0);

  // Payback: first month where cumulative hard savings cover price + running cost so far.
  let paybackMonths: number | null = null;
  if (totals.hardPerYear > 0) {
    let c = -price;
    for (let m = 1; m <= 120; m++) {
      c += (totals.hardPerYear / 12) * rampForMonth(m) - running / 12;
      if (c >= 0) {
        paybackMonths = m;
        break;
      }
    }
  }

  const peopleNotCounted = Math.max(0, totals.peopleFreed - totals.hiresAvoided);

  return {
    rows,
    pnl,
    totals,
    netValue3y: cum,
    netValue3yWithUpside: cumUp,
    roi3y,
    paybackMonths,
    // Year-1 EBITDA impact: savings less running cost. The TechJays price is treated
    // as a one-off build cost (year 0) and sits outside EBITDA.
    ebitdaYear1: pnl[1].hardSavings - pnl[1].runningCost,
    npv,
    capacityNotCounted: { people: peopleNotCounted, value: peopleNotCounted * hourValue },
    usedAssumptions: Array.from(used),
  };
}
