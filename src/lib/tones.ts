/** Where a number comes from: every chip and tile is coloured by this. "yours": changed by the prospect on their link. */
export type Tone = "prospect" | "ae" | "public" | "techjays" | "assumption" | "result" | "final" | "missing" | "yours";

/** The tones a calculator input can have before a prospect changes it. */
export type InputTone = Extract<Tone, "prospect" | "ae" | "assumption" | "missing">;

/** Tone by department key, for the staff counts. */
export type StaffTone = Record<string, Tone>;

/** The tone of a calculator input, from where its value came. */
export function inputTone(origin: string | null | undefined, value: number | null | undefined): InputTone {
  if (value == null) return "missing";
  if (origin === "apollo" || origin === "clay" || origin === "moldsets") return "prospect";
  if (origin === "manual") return "ae";
  return "assumption";
}
