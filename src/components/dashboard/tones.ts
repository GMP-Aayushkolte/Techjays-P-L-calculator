// Plain helpers shared by server pages and the client dashboard (no "use client", so servers can call them).

/** Where a number comes from. Every chip is coloured by this. "yours": changed by the prospect on their link. */
export type Tone = "prospect" | "ae" | "public" | "techjays" | "assumption" | "result" | "final" | "missing" | "yours";

/** Origin of a calculator input → chip colour. */
export function inputTone(origin: string | null | undefined, value: number | null | undefined): Tone {
  if (value == null) return "missing";
  if (origin === "apollo" || origin === "clay" || origin === "moldsets") return "prospect";
  if (origin === "manual") return "ae";
  return "assumption";
}
