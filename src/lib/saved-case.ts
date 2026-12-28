import { DEFAULT_SETTINGS, calculate, type CalcResult, type Inputs, type Settings } from "./calculator";
import { inputTone, type StaffTone } from "./tones";

/** The parts of a calculator_results row needed to show it again. */
export interface SavedRow {
  inputs: unknown;
  settings: unknown;
  outputs: unknown;
  computed_at: string;
}

type Meta = {
  overrides?: Record<string, number>;
  company: { name: string; domain: string | null; logo_url?: string | null };
  fields?: { field: string; value: number | null; origin: string | null }[];
};

export interface SavedCase {
  company: Meta["company"];
  date: string;
  /** Null when the result was saved by an earlier version of the calculator. */
  figures: {
    r: CalcResult;
    settings: Settings;
    staffTone: StaffTone;
    /** Settings the AE changed for this company. */
    changed: string[];
    /** What it was worked out from. Server only: can hold numbers from the call that clients don't see. */
    source: { inputs: Inputs; origins: Record<string, string | null> };
  } | null;
}

/** Recomputes a saved result from its inputs exactly as the calculator does, so it matches number for number. */
export function openSavedCase(row: SavedRow): SavedCase {
  const meta = row.inputs as Meta;
  const base = {
    company: meta.company,
    date: new Date(row.computed_at).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" }),
  };
  if ((row.outputs as { version?: number } | null)?.version !== 2 || !meta.fields) return { ...base, figures: null };

  const inputs: Inputs = Object.fromEntries(meta.fields.map((f) => [f.field, f.value]));
  const origins = Object.fromEntries(meta.fields.map((f) => [f.field, f.origin]));
  const settings: Settings = {
    ...DEFAULT_SETTINGS,
    ...(row.settings as Partial<Settings>),
    ...(meta.overrides ?? {}),
  };
  const r = calculate({ inputs, origins, settings });
  return {
    ...base,
    figures: {
      // Clients open these pages, and whatever a component is given reaches their browser: leave out the
      // warnings written for the AE.
      r: { ...r, flags: [], caps: [] },
      settings,
      changed: Object.keys(meta.overrides ?? {}),
      source: { inputs, origins },
      staffTone: Object.fromEntries(
        meta.fields.filter((f) => f.field.startsWith("dept_")).map((f) => [f.field, inputTone(f.origin, f.value)]),
      ),
    },
  };
}
