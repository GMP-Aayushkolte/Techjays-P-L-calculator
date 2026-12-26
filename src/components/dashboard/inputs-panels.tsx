"use client";
import { useState } from "react";
import { ArrowRight, ChevronDown, History, Link2, Loader2, PencilLine, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SourceBadge } from "./source-badge";
import { CompanyLogo } from "@/components/brand/company-logo";
import { Skeleton } from "@/components/ui/skeleton";
import { Tip } from "@/components/ui/tooltip";
import { cn, fmt, timeAgo } from "@/lib/utils";
import { PeoplePanel } from "./people-panel";
import { startTour } from "./guided-tour";
import { DEPARTMENTS, DISCOVERY_FIELDS, SOURCE_LABEL } from "@/lib/fields";
import { outputsForDept } from "@/lib/calculator";
import { ValueField, formatValue, conflictsFor } from "./value-field";
import type { SessionApi } from "./use-session";
import { areaName, stepNumbers } from "./outcomes-panels";

// ---------- Header card -------------------------------------------------------

/** One slim line: company, source status and the page's actions. */
export function CompanyBar({
  api,
  onRefresh,
  refreshing,
  onCall,
  onHistory,
  onSave,
  onProspect,
  onShare,
}: {
  api: SessionApi;
  onRefresh: () => void;
  refreshing: boolean;
  onCall: () => void;
  onHistory: () => void;
  onSave: () => void;
  onProspect: () => void;
  onShare: () => void;
}) {
  const { company } = api.data;
  const hq = [company.hq_city, company.hq_country].filter(Boolean).join(", ");
  return (
    <section
      data-tour="company"
      className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-card border border-line bg-card px-4 py-2.5"
    >
      <CompanyLogo name={company.name} domain={company.domain} logoUrl={company.logo_url} />
      <div className="min-w-0">
        <p className="truncate text-sm font-bold text-ink">
          {company.name}
          {company.domain && (
            <a
              href={`https://${company.domain}`}
              target="_blank"
              rel="noreferrer"
              className="ml-2 font-normal text-accent-ink hover:underline"
            >
              {company.domain}
            </a>
          )}
        </p>
        <p className="truncate text-xs text-ink-muted">
          {/* "updated 3 min ago" can read differently on the server and in the browser. */}
          <span suppressHydrationWarning>
            {[company.industry, hq && `HQ ${hq}`, `updated ${timeAgo(api.data.session.updated_at)}`]
              .filter(Boolean)
              .join(" · ")}
          </span>
          {api.saving && " · saving…"}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        {api.clayPending && (
          <span className="inline-flex h-6 items-center gap-1 rounded-full border border-line px-2.5 text-[11px] font-medium text-ink-muted">
            <Loader2 className="h-3.5 w-3.5 animate-spin" /> Loading more data
          </span>
        )}
        {company.domain && (
          <button
            onClick={onRefresh}
            disabled={refreshing}
            className="ml-1 text-xs font-semibold text-accent-ink hover:underline disabled:opacity-50"
          >
            {refreshing ? "Refreshing…" : "Refresh"}
          </button>
        )}
        <button
          type="button"
          onClick={startTour}
          className="ml-1 text-xs font-semibold text-accent-ink hover:underline"
        >
          Tour
        </button>
      </div>
      <div className="ml-auto flex flex-wrap items-center gap-2">
        <Button variant="outline" size="sm" onClick={onCall}>
          <PencilLine className="h-4 w-4" /> Call inputs
        </Button>
        <Button variant="ghost" size="sm" onClick={onHistory} aria-label="Edit history">
          <History className="h-4 w-4" /> {api.data.edits.length}
        </Button>
        <Button variant="outline" size="sm" onClick={onSave} disabled={api.saving}>
          <Save className="h-4 w-4" /> Save
        </Button>
        <Button variant="outline" size="sm" onClick={onProspect}>
          <Link2 className="h-4 w-4" /> Share with prospect
        </Button>
        <Button data-tour="cxo" variant="cta" size="md" onClick={onShare} disabled={api.saving} className="text-[15px]">
          Open CXO summary <ArrowRight className="h-4 w-4" />
        </Button>
      </div>
    </section>
  );
}

// ---------- Firmographics -----------------------------------------------------

export function FirmographicsPanel({ api }: { api: SessionApi }) {
  const fact = (k: string) => api.data.best.find((b) => b.field_key === k);
  const g6 = fact("growth_6m_pct");
  const g24 = fact("growth_24m_pct");
  const g12 = api.inputs.growth_12m_pct;
  const loading = api.clayPending;

  return (
    <section className="card">
      <p className="section-label">Firmographics</p>
      <div className="mt-4 space-y-3">
        <ValueField api={api} field="total_employees" unit="count" label="Total employees" />
        {loading && api.inputs.locations == null ? (
          <LoadingRow label="Locations" />
        ) : (
          <ValueField api={api} field="locations" unit="count" label="Locations" />
        )}
        {loading && g12 == null ? (
          <LoadingRow label="Growth, 12 months" />
        ) : (
          <ValueField api={api} field="growth_12m_pct" unit="pct" label="Growth, 12 months" />
        )}
      </div>

      <div className="mt-5 border-t border-line pt-4">
        <div className="flex items-end justify-between gap-4">
          <div className="grid flex-1 grid-cols-3 gap-3 text-sm">
            {[
              { k: "growth_6m_pct", label: "6 months", f: g6, v: g6?.value_num },
              { k: "growth_12m_pct", label: "12 months", f: fact("growth_12m_pct"), v: g12 },
              { k: "growth_24m_pct", label: "24 months", f: g24, v: g24?.value_num },
            ].map(({ k, label, f, v }) => {
              const others = conflictsFor(k, api.data.facts, v ?? null, f?.source);
              return (
                <div key={k}>
                  <p className="text-xs text-ink-muted">{label}</p>
                  <Tip
                    content={
                      others.length
                        ? others.map((o) => `${SOURCE_LABEL[o.source]}: ${formatValue(o.value_num, "pct")}`).join(" · ")
                        : null
                    }
                  >
                    <p className="mt-0.5 font-heading text-lg font-bold text-ink tnum">
                      {v == null ? "–" : fmt.pct(v, 2)}
                    </p>
                  </Tip>
                  {k === "growth_12m_pct" ? (
                    <SourceBadge
                      kind={
                        api.drafts[k] !== undefined
                          ? "manual"
                          : api.data.inputs.find((i) => i.field_key === k)?.value_num == null
                            ? "default"
                            : api.data.inputs.find((i) => i.field_key === k)!.origin
                      }
                      className="mt-1"
                    />
                  ) : (
                    <SourceBadge kind={f?.source ?? "default"} className="mt-1" />
                  )}
                </div>
              );
            })}
          </div>
          <GrowthTrend points={[annualise(g24?.value_num, 24), annualise(g12, 12), annualise(g6?.value_num, 6)]} />
        </div>
        <p className="mt-2 text-xs text-ink-muted">
          Headcount growth over each window. The trend line shows them per year, oldest to newest. The 12-month figure
          sets hires planned.
        </p>
      </div>
    </section>
  );
}

function LoadingRow({ label }: { label: string }) {
  return (
    <div className="flex items-center gap-2">
      <span className="flex-1 text-sm text-ink">{label}</span>
      <span className="inline-flex items-center gap-1 text-[11px] text-ink-muted">
        <Loader2 className="h-3 w-3 animate-spin" /> Loading
      </span>
      <Skeleton className="h-9 w-28" />
      <span className="w-14" />
    </div>
  );
}

/** Growth over an N-month window, as a yearly rate, so 6, 12 and 24 months compare like for like. */
function annualise(pct: number | null | undefined, months: number): number | null {
  if (pct == null) return null;
  return (Math.pow(1 + pct / 100, 12 / months) - 1) * 100;
}

/** Tiny trend: 24 → 12 → 6 months (annualised), in the accent colour. */
function GrowthTrend({ points }: { points: (number | null)[] }) {
  const vals = points.filter((p): p is number => p != null);
  if (vals.length < 2) return null;
  const w = 96,
    h = 36,
    pad = 4;
  const min = Math.min(0, ...vals),
    max = Math.max(...vals, 0.01);
  const xs = points.map((_, i) => pad + (i * (w - 2 * pad)) / (points.length - 1));
  const y = (v: number) => h - pad - ((v - min) / (max - min || 1)) * (h - 2 * pad);
  const pts = points
    .map((p, i) => (p == null ? null : `${xs[i]},${y(p)}`))
    .filter(Boolean)
    .join(" ");
  return (
    <svg
      width={w}
      height={h}
      viewBox={`0 0 ${w} ${h}`}
      aria-label="Growth trend: 24, 12 and 6 months"
      className="shrink-0"
    >
      <line x1={pad} x2={w - pad} y1={y(0)} y2={y(0)} stroke="rgb(var(--line))" />
      <polyline
        points={pts}
        fill="none"
        stroke="rgb(var(--ink))"
        strokeWidth={2}
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      {points.map((p, i) =>
        p == null ? null : <circle key={i} cx={xs[i]} cy={y(p)} r={2.5} fill="rgb(var(--ink))" />,
      )}
    </svg>
  );
}

// ---------- Staff per department ---------------------------------------------

/** Counted from the employee profiles and shown, but no area of the calculator uses it. */
const OTHER_DEPARTMENTS = [{ key: "dept_other", label: "Other", note: "Unclear or missing job titles" }];

export function StaffTable({ api }: { api: SessionApi }) {
  // Departments no calculator area uses: counted from the employee profiles so the total is complete.
  const factOf = (k: string) =>
    (api.data.best.find((f) => f.field_key === k) ?? api.data.facts.find((f) => f.field_key === k))?.value_num ?? null;
  // The calculator's staff as used: aligned so the departments never add up to more than total employees.
  const used = api.result.staff;
  const usedOf = (k: string) => used.values[k] ?? null;
  const extra = OTHER_DEPARTMENTS.map((d) => ({
    ...d,
    found: api.inputs[d.key] ?? factOf(d.key),
    staff: usedOf(d.key) ?? factOf(d.key),
  })).filter((d) => d.staff != null);
  const total =
    Object.values(used.values).reduce<number>((a, v) => a + (v ?? 0), 0) +
    (used.values.dept_other == null ? extra.reduce((a, d) => a + (d.staff ?? 0), 0) : 0);
  const employees = api.inputs.total_employees;
  const steps = stepNumbers(api.result);
  const [peopleDept, setPeopleDept] = useState("");
  // Folded by default, like a dropdown: the header (total staff) shows, the departments and people open on click.
  const [open, setOpen] = useState(false);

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
              {open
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
                  const ids = outputsForDept(d.key).filter((id) => steps[id]);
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
                        {ids.length > 0 && (
                          <p className="mt-0.5 flex flex-wrap gap-1">
                            {ids.map((id) => (
                              <span
                                key={id}
                                title={areaName(id)}
                                className="rounded bg-tile px-1.5 py-px text-[10px] font-semibold text-ink-muted"
                              >
                                {id} {areaName(id)}
                              </span>
                            ))}
                          </p>
                        )}
                      </div>
                      <div className="w-[104px] shrink-0">
                        <ValueField api={api} field={d.key} unit="count" compact dense />
                        {differs && (
                          <span className="mt-0.5 block pr-1 text-right text-[10px] text-ink-muted">
                            uses {fmt.int(usedOf(d.key) ?? 0)}
                          </span>
                        )}
                      </div>
                    </li>
                  );
                })}
                {extra.map((d) => {
                  const on = peopleDept === d.key;
                  return (
                    <li key={d.key} className={cn("flex items-center gap-3 px-5 py-2", on ? "bg-tile/70" : "bg-bg/50")}>
                      <div className="min-w-0 flex-1">
                        <button
                          type="button"
                          onClick={() => setPeopleDept(on ? "" : d.key)}
                          aria-pressed={on}
                          className={cn(
                            "text-left text-[13px] font-medium underline-offset-2 hover:underline",
                            on ? "text-accent-ink" : "text-ink",
                          )}
                        >
                          {d.label}
                        </button>
                        <p className="text-[11px] text-ink-muted">
                          {d.note ? `${d.note} · ` : ""}shown only, not used in the calculation
                        </p>
                      </div>
                      <p className="w-[104px] shrink-0 pr-3 text-right text-[13px] font-semibold tnum text-ink">
                        {fmt.int(d.staff ?? 0)}
                        {used.scaled && d.found != null && d.found !== d.staff && (
                          <span className="block text-[10px] font-normal text-ink-muted">
                            of {fmt.int(d.found)} found
                          </span>
                        )}
                      </p>
                    </li>
                  );
                })}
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
                  preview={api.data.session.id === "00000000-0000-0000-0000-000000000000"}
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

// ---------- Discovery inputs --------------------------------------------------

export function DiscoveryPanel({ api }: { api: SessionApi }) {
  return (
    <section className="card">
      <p className="section-label">Discovery inputs</p>
      <p className="mt-1 text-xs text-ink-muted">From the call. When filled, these replace the matching assumptions.</p>
      <div className="mt-4 space-y-3">
        {DISCOVERY_FIELDS.map((f) => (
          <ValueField key={f.key} api={api} field={f.key} unit={f.unit} label={f.label} withNote />
        ))}
      </div>
    </section>
  );
}
