import {
  COUNTED_AREAS,
  USE_CASES,
  alignStaff,
  calculate,
  isDeptRateKey,
  type CalcResult,
  type Inputs,
  type Settings,
} from "./calculator";
import { DEPARTMENTS } from "./fields";

/** What a prospect changed on their link. Everything else stays as Techjays saved it. */
export interface ProspectEdits {
  inputs: Record<string, number>;
  settings: Record<string, number>;
}
export const NO_EDITS: ProspectEdits = { inputs: {}, settings: {} };

/** The numbers a prospect's calculator starts from. */
export interface ProspectBase {
  inputs: Inputs;
  settings: Settings;
}

// Prospects change facts about their own company: staff, time on the task and cost per hour. The AI time cut
// and the safety cut are Techjays' to set, so they are shown but locked.
const INPUTS = new Set<string>([...DEPARTMENTS.map((d) => d.key), "estimates_per_year", "minutes_per_estimate"]);
const SHARES = new Set<string>(USE_CASES.filter((u) => !u.upside && u.share).map((u) => u.share as string));

export const canEdit = (key: string) => INPUTS.has(key) || SHARES.has(key) || isDeptRateKey(key);

/** Why a number can't be used, or null when it is fine. */
export function editProblem(key: string, v: unknown): string | null {
  if (!canEdit(key)) return "This number can't be changed.";
  if (typeof v !== "number" || !Number.isFinite(v) || v < 0) return "Enter a number of 0 or more.";
  if (SHARES.has(key)) return v > 1 ? "Time on task can't be more than 100%." : null;
  if (isDeptRateKey(key)) return v > 10_000 ? "Enter a cost per hour of $10,000 or less." : null;
  return v > 10_000_000 ? "That number is too large." : null;
}

/** Keeps only changes a prospect may make, whatever was sent or stored. */
export function cleanEdits(v: unknown): ProspectEdits {
  const pick = (part: unknown, isInput: boolean) =>
    Object.fromEntries(
      Object.entries(part && typeof part === "object" && !Array.isArray(part) ? part : {}).filter(
        ([k, n]) => INPUTS.has(k) === isInput && editProblem(k, n) === null,
      ),
    ) as Record<string, number>;
  const { inputs, settings } = (v && typeof v === "object" ? v : {}) as { inputs?: unknown; settings?: unknown };
  return { inputs: pick(inputs, true), settings: pick(settings, false) };
}

/**
 * The starting numbers, cut down to what the prospect's page needs. Staff counts are fitted to the headcount
 * here, once, and the headcount is left out: otherwise changing one team would quietly rescale the others.
 */
export function prospectBase(inputs: Inputs, origins: Record<string, string | null>, settings: Settings): ProspectBase {
  const fitted = alignStaff(inputs, origins).values;
  const all: Inputs = { ...inputs, ...fitted };
  return { inputs: Object.fromEntries([...INPUTS].map((k) => [k, all[k] ?? null])), settings };
}

/** The case with the prospect's changes in it. Runs in the prospect's browser on every change. */
export function prospectResult(base: ProspectBase, edits: ProspectEdits): { r: CalcResult; settings: Settings } {
  const settings = { ...base.settings, ...edits.settings } as Settings;
  const inputs = { ...base.inputs, ...edits.inputs };
  const r = calculate({ inputs, settings, areas: COUNTED_AREAS, scenario: "base" });
  return { r: { ...r, flags: [], caps: [] }, settings };
}
