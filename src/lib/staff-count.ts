import type { Fact } from "./session-data";

const MINUTE = 60_000;
/** Above this many employees the full count reads hundreds of pages, so it needs longer. */
const BIG_COMPANY = 10_000;

/**
 * When the full staff count was saved, or "" when there is none. A lookup saves two counts: a quick one with
 * totals for some departments, then the full one with every department and the people's names. Only the full
 * count saves "Other", so that is the field that tells them apart.
 */
export function fullCountStamp(facts: Pick<Fact, "field_key" | "source" | "fetched_at">[]): string {
  return facts
    .filter((f) => f.field_key === "dept_other" && f.source === "apollo")
    .reduce((m, f) => (f.fetched_at && f.fetched_at > m ? f.fetched_at : m), "");
}

/** How long after a lookup to keep checking for the full count. */
export function staffWaitMs(employees: number | null | undefined, hasFullCount: boolean): number {
  return !hasFullCount && (employees ?? 0) > BIG_COMPANY ? 30 * MINUTE : 8 * MINUTE;
}
