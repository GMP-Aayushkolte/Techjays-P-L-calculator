import { STAFF_KEYS } from "./fields";
import { departmentOf, normalTitle } from "./title-rules";

/** What the people-count workflow sends back: [first name, last-name initial, job title] per person. */
export interface CountResult {
  people: [string, string, string][];
  /** Everyone Apollo lists for the company; more than `people` when the list was cut short. */
  total: number;
  /** Apollo's own totals for some departments, used when the list was cut short. */
  departments: Record<string, number>;
}

/** The same short key the n8n lookup workflow gives a person, so a later Clay list merges without repeats. */
function hash(s: string) {
  let a = 0xdeadbeef;
  let b = 0x41c6ce57;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    a = Math.imul(a ^ c, 2654435761);
    b = Math.imul(b ^ c, 1597334677);
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (b >>> 0).toString(36) + (a >>> 0).toString(36);
}
const plain = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[^a-z]/g, "");
const count = (v: unknown) => (Number.isFinite(Number(v)) && Number(v) > 0 ? Math.round(Number(v)) : 0);

/** Checks what came in: null when it is not a count. */
export function readCount(body: unknown): CountResult | null {
  const b = body as Partial<CountResult> | null;
  if (!b || !Array.isArray(b.people) || b.people.length > 20_000) return null;
  const people = b.people
    .filter((p): p is [string, string, string] => Array.isArray(p) && p.slice(0, 3).every((v) => typeof v === "string"))
    .map((p): [string, string, string] => [
      p[0].trim().slice(0, 60),
      p[1].trim().slice(0, 1),
      p[2].trim().slice(0, 200),
    ]);
  if (!people.length) return null;
  const departments = Object.fromEntries(
    Object.entries(b.departments ?? {})
      .filter(([k]) => STAFF_KEYS.includes(k))
      .map(([k, v]) => [k, count(v)]),
  );
  return { people, total: Math.max(count(b.total), people.length), departments };
}

/**
 * The staff count to save, in the shape the n8n lookup workflow saves it: `facts` per department and the people list.
 * `known` = department numbers already held, kept when the list was cut short and says nothing better.
 */
export function buildCount(c: CountResult, known: Record<string, number>) {
  const seen = new Set<string>();
  const people: string[][] = [];
  c.people.forEach(([first, last, jobTitle], i) => {
    const title = normalTitle(jobTitle);
    // Surnames are only an initial here, so two people can look the same. Both count: the workflow already sent each once.
    let key = first && last && title ? "n" + hash(`${plain(first)}|${plain(last)}|${title}`) : `u${i}`;
    if (seen.has(key)) key = `u${i}`;
    seen.add(key);
    const name = first + (last ? ` ${last.toUpperCase()}.` : "");
    people.push(["", key, title, "a", name, "", departmentOf(title), ""]);
  });

  const facts: Record<string, number> = Object.fromEntries(STAFF_KEYS.map((k) => [k, 0]));
  for (const p of people) facts[p[6]] += 1;
  const partial = c.people.length < c.total * 0.9;
  if (partial) {
    // Only the first part of a very large company was read: its share per department would mislead.
    for (const k of STAFF_KEYS) facts[k] = c.departments[k] ?? known[k] ?? facts[k];
    facts.dept_other = 0;
    facts.dept_other = Math.max(0, c.total - Object.values(facts).reduce((a, v) => a + v, 0));
  }
  const raw = {
    method: "apollo people search, sorted by title rules",
    unique_people: people.length,
    read: { apollo_profiles: c.people.length, apollo_total_entries: c.total },
    partial,
    counts: facts,
    people,
    countries: {},
  };
  return { facts, raw };
}
