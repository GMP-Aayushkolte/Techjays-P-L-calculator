// Field keys, labels and sources shared by the server and the dashboard.
// Keys match calculator_inputs.field_key and company_facts.field_key in supabase-full-setup.sql.

export type DbSource = "apollo" | "clay" | "moldsets" | "manual" | "default";

/** What the AE sees for each database source value. */
export const SOURCE_LABEL: Record<DbSource, string> = {
  // Data providers are not named in the app: every looked-up value is "Company data".
  apollo: "Company data",
  clay: "Company data",
  moldsets: "Company data",
  manual: "Manual",
  default: "Empty",
};

export const DEPARTMENTS = [
  { key: "dept_sales", label: "Sales" },
  { key: "dept_estimating", label: "Estimating" },
  { key: "dept_admin", label: "Admin / project coordination" },
  { key: "dept_finance", label: "Finance" },
  { key: "dept_customer_service", label: "Customer service" },
  { key: "dept_hr", label: "HR" },
  { key: "dept_operations", label: "Operations" },
  { key: "dept_engineering", label: "Engineering / R&D" },
  { key: "dept_it", label: "IT" },
  { key: "dept_marketing", label: "Marketing" },
  { key: "dept_legal", label: "Legal / compliance" },
  { key: "dept_management", label: "Management" },
] as const;
export type DeptKey = (typeof DEPARTMENTS)[number]["key"];

/** Every staff count a lookup fills: the calculator's departments, plus people whose job title is unclear. */
export const STAFF_KEYS: readonly string[] = [...DEPARTMENTS.map((d) => d.key), "dept_other"];

const FIRMOGRAPHIC_FIELDS = [
  { key: "total_employees", label: "Total employees", unit: "count" },
  { key: "locations", label: "Locations", unit: "count" },
  { key: "growth_12m_pct", label: "Headcount growth, 12 months", unit: "pct" },
] as const;

export const DISCOVERY_FIELDS = [
  { key: "estimates_per_year", label: "Estimates or quotes per year", unit: "count" },
  { key: "minutes_per_estimate", label: "Minutes per estimate", unit: "minutes" },
  { key: "win_rate_pct", label: "Current win rate", unit: "pct" },
  { key: "target_win_rate_pct", label: "Target win rate", unit: "pct" },
  { key: "avg_job_value", label: "Average job value", unit: "usd" },
] as const;

export type FieldUnit = "count" | "pct" | "usd" | "minutes";

export const ALL_INPUT_KEYS = [
  ...FIRMOGRAPHIC_FIELDS.map((f) => f.key),
  ...DEPARTMENTS.map((d) => d.key),
  ...DISCOVERY_FIELDS.map((f) => f.key),
] as string[];

export const FIELD_LABEL: Record<string, string> = Object.fromEntries([
  ...FIRMOGRAPHIC_FIELDS.map((f) => [f.key, f.label]),
  ...DEPARTMENTS.map((d) => [d.key, `${d.label} staff`]),
  ...DISCOVERY_FIELDS.map((f) => [f.key, f.label]),
  ["growth_6m_pct", "Headcount growth, 6 months"],
  ["growth_24m_pct", "Headcount growth, 24 months"],
]);
