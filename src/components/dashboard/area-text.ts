import type { DeptKey } from "@/lib/fields";
import type { OutputRow } from "@/lib/calculator";
import { fmt } from "@/lib/utils";

// Wording and number formats shared by the calculator's tables.

export const DEPT_NOUN: Record<DeptKey, string> = {
  dept_estimating: "estimators",
  dept_admin: "admin staff",
  dept_sales: "sales people",
  dept_finance: "finance staff",
  dept_customer_service: "service staff",
  dept_hr: "HR staff",
  dept_operations: "operations staff",
  dept_engineering: "engineers",
  dept_it: "IT staff",
  dept_marketing: "marketing staff",
  dept_legal: "legal staff",
  dept_management: "managers",
};

/** The task each area's "time on task" is about. */
export const SHARE_NOUN: Record<string, string> = {
  B1: "time spent quoting",
  B3: "time on documents",
  B4: "time coordinating",
  B5: "time on invoicing",
  B6: "time on reports",
  B7: "time in the inbox",
  B8: "time on HR admin",
  B9: "time dispatching",
  B10: "time on site reports",
  B11: "time on documents and specs",
  B12: "time on helpdesk tickets",
  B13: "time writing content",
  B14: "time reviewing contracts",
  B15: "time on reports and briefings",
};

/** Client work that backs an area's AI time cut. */
export const PROOF: Partial<Record<string, string>> = {
  B1: "Vortex, Specialty Pipes & Tubes, Cowboy Logistics",
  B3: "ACCO submittals, Techjays deck system",
};

/** The line under an area's name: the team and what its time goes to. */
export function areaDetail(row: OutputRow): string {
  const team = DEPT_NOUN[row.dept].replace(/^./, (c) => c.toUpperCase());
  return `${team} · ${row.basis === "discovery" ? "estimates × minutes from the call" : SHARE_NOUN[row.id]}`;
}

/** $239k, $27.9M: money in the tables. */
export const money = (v: number) => fmt.usdShort(v).replace("K", "k");

/** 60%, 72.7%: one decimal only when it says something. */
export const percent = (v: number) => {
  const p = v * 100;
  return `${Math.abs(p % 1) < 0.05 ? p.toFixed(0) : p.toFixed(1)}%`;
};
