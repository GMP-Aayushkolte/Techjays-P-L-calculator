"use client";
import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { AREAS } from "@/lib/calculator";
import { DEPARTMENTS } from "@/lib/fields";
import { cn, fmt } from "@/lib/utils";
import { PeoplePanel } from "./people-panel";
import type { SessionApi } from "./use-session";
import { ValueField } from "./value-field";

/** Staff per department with the areas each one feeds, and the people behind the counts. */
export function StaffTable({ api, preview }: { api: SessionApi; preview: boolean }) {
  // The calculator's staff as used: aligned so the departments never add up to more than total employees.
  const used = api.result.staff;
  const usedOf = (k: string) => used.values[k] ?? null;
  // "Other" has no calculator area: it is shown so the total is complete.
  const otherFact = [...api.data.best, ...api.data.facts].find((f) => f.field_key === "dept_other")?.value_num ?? null;
  const other = { found: api.inputs.dept_other ?? otherFact, staff: usedOf("dept_other") ?? otherFact };
  const total =
    Object.values(used.values).reduce<number>((a, v) => a + (v ?? 0), 0) +
    (used.values.dept_other == null ? (other.staff ?? 0) : 0);
  const employees = api.inputs.total_employees;
  const [peopleDept, setPeopleDept] = useState("");
  // Folded by default, like a dropdown: the header (total staff) shows, the departments and people open on click.
  const [open, setOpen] = useState(false);

  // Only the quick first count is in: some departments have no number yet, and there are no names.
  const quickOnly = !preview && !api.staffStamp && total > 0;

  const footer = employees ? (
    used.scaled ? (
      <>
        Matches {fmt.int(employees)} {employees === 1 ? "employee" : "employees"}: {fmt.int(used.found)}{" "}
        {used.found === 1 ? "person" : "people"} found, scaled to the company total
      </>
    ) : total === employees ? (
      "Matches total employees"
    ) : (
      <>
        {fmt.pct((total / employees) * 100, 0)} of {fmt.int(employees)} {employees === 1 ? "employee" : "employees"}
        {total > employees && <span className="ml-1 text-bad">: more than the company total</span>}
      </>
    )
  ) : (
    "Total employees unknown"
  );

  return (
    <section className="overflow-hidden rounded-card border border-line bg-card">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-controls="staff-per-department"
        className="flex w-full flex-wrap items-end justify-between gap-x-6 gap-y-1 px-5 pb-3 pt-4 text-left transition-colors hover:bg-bg/40"
      >
        <div className="flex items-start gap-3">
          <ChevronDown
            className={cn(
              "mt-0.5 h-5 w-5 shrink-0 text-ink-muted transition-transform duration-300 ease-brand",
              open && "rotate-180",
            )}
            aria-hidden
          />
          <div>
            <h3 className="font-heading text-[17px] font-bold leading-tight text-ink">Staff per department</h3>
            <p className="mt-0.5 text-xs text-ink-muted">
              {quickOnly
                ? api.staffPending
                  ? "Quick first count. The full count is still running and fills in the other departments and the names."
                  : "Quick first count only: the full count has not come in, so some departments and the names are missing."
                : open
                  ? "Apollo, MoltSets and Clay profiles, each person counted once, sorted by job title. Click a department to see its people."
                  : "Click to see the count per department and the people found."}
            </p>
          </div>
        </div>
        <p className="text-right">
          <span className="font-heading text-2xl font-bold tnum text-ink">{fmt.int(total)}</span>
          <span className="ml-1.5 text-xs text-ink-muted">staff</span>
          <span className="block text-[11px] text-ink-muted">{footer}</span>
        </p>
      </button>
      {/* The body folds open and shut smoothly (grid rows 0fr to 1fr); folded, it is out of the tab order. */}
      <div
        id="staff-per-department"
        inert={!open}
        className={cn(
          "grid transition-[grid-template-rows] duration-300 ease-brand",
          open ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
        )}
      >
        <div className="min-h-0 overflow-hidden">
          <div className="grid border-t border-line lg:grid-cols-2 lg:divide-x lg:divide-line">
            {/* Left half: the count per department. Click a department to list its people on the right. */}
            <div className="min-w-0">
              <ul className="divide-y divide-line">
                {DEPARTMENTS.map((d) => {
                  const areas = AREAS.filter((a) => a.dept === d.key);
                  const differs = used.scaled && api.inputs[d.key] != null && usedOf(d.key) !== api.inputs[d.key];
                  const on = peopleDept === d.key;
                  return (
                    <li
                      key={d.key}
                      className={cn(
                        "flex items-center gap-3 px-5 py-2 transition-colors",
                        on ? "bg-tile/70" : "hover:bg-bg/60",
                      )}
                    >
                      <div className="min-w-0 flex-1">
                        <button
                          type="button"
                          onClick={() => setPeopleDept(on ? "" : d.key)}
                          aria-pressed={on}
                          title={on ? "Show everyone" : `List the people in ${d.label}`}
                          className={cn(
                            "truncate text-left text-[13px] font-medium underline-offset-2 hover:underline",
                            on ? "text-accent-ink" : "text-ink",
                          )}
                        >
                          {d.label}
                        </button>
                        {areas.length > 0 && (
                          <p className="mt-0.5 flex flex-wrap gap-1">
                            {areas.map(({ id, name }) => (
                              <span
                                key={id}
                                title={name}
                                className="rounded bg-tile px-1.5 py-px text-[10px] font-semibold text-ink-muted"
                              >
                                {id} {name}
                              </span>
                            ))}
                          </p>
                        )}
                      </div>
                      <div className="w-[104px] shrink-0">
                        <ValueField api={api} field={d.key} unit="count" dense />
                        {differs && (
                          <span className="mt-0.5 block pr-1 text-right text-[10px] text-ink-muted">
                            uses {fmt.int(usedOf(d.key) ?? 0)}
                          </span>
                        )}
                      </div>
                    </li>
                  );
                })}
                {other.staff != null && (
                  <li
                    className={cn(
                      "flex items-center gap-3 px-5 py-2",
                      peopleDept === "dept_other" ? "bg-tile/70" : "bg-bg/50",
                    )}
                  >
                    <div className="min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={() => setPeopleDept((d) => (d === "dept_other" ? "" : "dept_other"))}
                        aria-pressed={peopleDept === "dept_other"}
                        className={cn(
                          "text-left text-[13px] font-medium underline-offset-2 hover:underline",
                          peopleDept === "dept_other" ? "text-accent-ink" : "text-ink",
                        )}
                      >
                        Other
                      </button>
                      <p className="text-[11px] text-ink-muted">
                        Unclear or missing job titles · shown only, not used in the calculation
                      </p>
                    </div>
                    <p className="w-[104px] shrink-0 pr-3 text-right text-[13px] font-semibold tnum text-ink">
                      {fmt.int(other.staff)}
                      {used.scaled && other.found != null && other.found !== other.staff && (
                        <span className="block text-[10px] font-normal text-ink-muted">
                          of {fmt.int(other.found)} found
                        </span>
                      )}
                    </p>
                  </li>
                )}
              </ul>
            </div>
            {/* Right half: the people behind the numbers, with their LinkedIn profiles. On wide screens it
            takes exactly the height of the department list and scrolls inside, so neither half leaves a gap. */}
            <div className="relative min-w-0 border-t border-line lg:border-t-0">
              <div className="lg:absolute lg:inset-0">
                <PeoplePanel
                  sessionId={api.data.session.id}
                  company={api.data.company.name}
                  dept={peopleDept}
                  onDept={setPeopleDept}
                  refreshKey={api.staffStamp}
                  counting={api.staffPending}
                  quickOnly={quickOnly}
                  onCount={api.startCount}
                  preview={preview}
                />
              </div>
            </div>
          </div>
          <p className="border-t border-line px-5 py-3 text-[11px] leading-relaxed text-ink-muted">
            Each person is counted once (same LinkedIn profile, or same name and job title). Profiles include some
            former staff, so looked-up counts above total employees are scaled down to match it; numbers you type are
            kept. Click any number to change it.
          </p>
        </div>
      </div>
    </section>
  );
}
