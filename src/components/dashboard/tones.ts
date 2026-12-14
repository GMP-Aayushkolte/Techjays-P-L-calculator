// Plain helpers shared by server pages and the client dashboard (no "use client", so servers can call them).
import { fmt } from "@/lib/utils";
import { DEPARTMENTS } from "@/lib/fields";

/** Where a number comes from. Every chip is coloured by this. */
export type Tone = "prospect" | "ae" | "public" | "techjays" | "assumption" | "result" | "final" | "missing";

/** Origin of a calculator input → chip colour. */
export function inputTone(origin: string | null | undefined, value: number | null | undefined): Tone {
  if (value == null) return "missing";
  if (origin === "apollo" || origin === "clay" || origin === "moldsets") return "prospect";
  if (origin === "manual") return "ae";
  return "assumption";
}

export function staffSummary(inputs: Record<string, number | null | undefined>) {
  const vals = DEPARTMENTS.map((d) => inputs[d.key]).filter((v): v is number => typeof v === "number");
  return vals.length ? `${vals.slice(0, 3).map((v) => fmt.int(v)).join(", ")}${vals.length > 3 ? " …" : ""}` : "Staff counts";
}
