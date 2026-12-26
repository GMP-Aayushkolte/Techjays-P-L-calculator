import type { PeoplePage, Person } from "@/app/api/sessions/[id]/people/route";

/** Made-up people for the local preview (development only). Loaded on demand, so visitors never download it. */
export function samplePeople(q: string, dept: string, offset: number, limit: number): PeoplePage {
  const first = ["Jane", "Omar", "Priya", "Lucas", "Mei", "Tom", "Ana", "Sam", "Nia", "Raj", "Elena", "Kofi"];
  const last = ["Smith", "Garcia", "Patel", "Brown", "Chen", "Okafor", "Silva", "Nguyen", "Kim", "Rossi"];
  const roles: [string, string][] = [
    ["sales manager", "dept_sales"],
    ["estimator", "dept_estimating"],
    ["project coordinator", "dept_admin"],
    ["accountant", "dept_finance"],
    ["customer service representative", "dept_customer_service"],
    ["hr generalist", "dept_hr"],
    ["operations manager", "dept_operations"],
    ["mechanical engineer", "dept_engineering"],
    ["it support specialist", "dept_it"],
    ["marketing manager", "dept_marketing"],
    ["legal counsel", "dept_legal"],
    ["vice president of operations", "dept_management"],
    ["", "dept_other"],
  ];
  const all: Person[] = Array.from({ length: 180 }, (_, i) => {
    const [title, d] = roles[i % roles.length];
    const f = first[i % first.length];
    const l = last[(i * 7) % last.length];
    const full = i % 3 !== 0;
    return {
      name: full ? `${f} ${l}` : `${f} ${l.charAt(0)}.`,
      title,
      dept: d,
      url: i % 2 === 0 ? `https://www.linkedin.com/in/${f.toLowerCase()}-${l.toLowerCase()}-${i}` : null,
      src: ["a", "am", "m", "mc"][i % 4],
      country: [null, "United States", "India", "United States", "Philippines", null, "Canada"][i % 7],
    };
  });
  const byDept: Record<string, number> = {};
  for (const p of all) byDept[p.dept] = (byDept[p.dept] ?? 0) + 1;
  const hits = all.filter(
    (p) =>
      (!dept || p.dept === dept) &&
      (!q ||
        p.name.toLowerCase().includes(q.toLowerCase()) ||
        p.title.includes(q.toLowerCase()) ||
        !!p.country?.toLowerCase().includes(q.toLowerCase())),
  );
  return {
    total: all.length,
    matched: hits.length,
    withLinkedIn: all.filter((p) => p.url).length,
    byDept,
    countries: {},
    companyCountries: {},
    people: hits.slice(offset, offset + limit),
  };
}
