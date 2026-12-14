"use client";
import { ArrowRight, Check, History, Loader2, PencilLine, Save, SlidersHorizontal, X, AlertTriangle, MinusCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SourceBadge } from "@/components/source-badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Tip } from "@/components/ui/tooltip";
import { cn, fmt, timeAgo } from "@/lib/utils";
import { DEPARTMENTS, DISCOVERY_FIELDS, SOURCE_LABEL, type ProviderSource, type Scenario } from "@/lib/fields";
import { outputsForDept, USE_CASES } from "@/lib/calculator";

const DEPT_NAME: Record<string, string> = Object.fromEntries(DEPARTMENTS.map((d) => [d.key, d.label]));
import type { SourceStatus } from "@/lib/session-data";
import { ValueField, formatValue, conflictsFor } from "./value-field";
import type { SessionApi } from "./use-session";
import { stepNumbers, stepTitle } from "./outcomes-panels";

// ---------- Header card -------------------------------------------------------

/** One slim line: company, source status and the page's actions. */
export function CompanyBar({
  api,
  onRefresh,
  refreshing,
  onProject,
  onCall,
  onHistory,
  onSave,
  onShare,
}: {
  api: SessionApi;
  onRefresh: () => void;
  refreshing: boolean;
  onProject: () => void;
  onCall: () => void;
  onHistory: () => void;
  onSave: () => void;
  onShare: () => void;
}) {
  const { company } = api.data;
  const hq = [company.hq_city, company.hq_country].filter(Boolean).join(", ");
  return (
    <section className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-card border border-line bg-card px-4 py-2.5">
      <div className="min-w-0">
        <p className="truncate text-sm font-bold text-ink">
          {company.name}
          {company.domain && (
            <a href={`https://${company.domain}`} target="_blank" rel="noreferrer" className="ml-2 font-normal text-accent-ink hover:underline">
              {company.domain}
            </a>
          )}
        </p>
        <p className="truncate text-xs text-ink-muted">
          {[company.industry, hq && `HQ ${hq}`, `updated ${timeAgo(api.data.session.updated_at)}`].filter(Boolean).join(" · ")}
          {api.saving && " · saving…"}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        {api.data.sources.map((s) => (
          <SourceChip key={s.source} s={s} pending={s.source === "clay" && api.clayPending} />
        ))}
        {company.domain && (
          <button onClick={onRefresh} disabled={refreshing} className="ml-1 text-xs font-semibold text-accent-ink hover:underline disabled:opacity-50">
            {refreshing ? "Refreshing…" : "Refresh"}
          </button>
        )}
      </div>
      <div className="ml-auto flex flex-wrap items-center gap-2">
        <Button variant="primary" size="sm" onClick={onProject}>
          <SlidersHorizontal className="h-4 w-4" /> Project &amp; areas
        </Button>
        <Button variant="outline" size="sm" onClick={onCall}>
          <PencilLine className="h-4 w-4" /> Call inputs
        </Button>
        <Button variant="ghost" size="sm" onClick={onHistory} aria-label="Edit history">
          <History className="h-4 w-4" /> {api.data.edits.length}
        </Button>
        <Button variant="outline" size="sm" onClick={onSave} disabled={api.saving}>
          <Save className="h-4 w-4" /> Save
        </Button>
        <button className="link-arrow text-sm" onClick={onShare} disabled={api.saving}>
          Share <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    </section>
  );
}

function SourceChip({ s, pending }: { s: SourceStatus; pending: boolean }) {
  const name = SOURCE_LABEL[s.source];
  const state = pending ? "pending" : s.state;
  const map: Record<SourceStatus["state"], { icon: React.ReactNode; text: string; cls: string }> = {
    ok: { icon: <Check className="h-3.5 w-3.5" />, text: "", cls: "border-line text-ink" },
    pending: { icon: <Loader2 className="h-3.5 w-3.5 animate-spin" />, text: "loading", cls: "border-line text-ink-muted" },
    not_found: { icon: <X className="h-3.5 w-3.5" />, text: "not found", cls: "border-line text-ink-muted" },
    error: { icon: <X className="h-3.5 w-3.5" />, text: "error", cls: "border-bad/40 text-bad" },
    rate_limited: { icon: <AlertTriangle className="h-3.5 w-3.5" />, text: "limit reached", cls: "border-assumption/50 text-assumption" },
    none: { icon: <MinusCircle className="h-3.5 w-3.5" />, text: "no data yet", cls: "border-line text-ink-muted" },
  };
  const m = map[state];
  return (
    <Tip content={s.fetched_at ? `Fetched ${new Date(s.fetched_at).toLocaleString()}` : null}>
      <span className={cn("inline-flex h-6 items-center gap-1 rounded-full border px-2.5 text-[11px] font-medium", m.cls)}>
        {name} {m.icon} {m.text && <span>{m.text}</span>}
      </span>
    </Tip>
  );
}

// ---------- Banners -----------------------------------------------------------

export function DataBanners({ api }: { api: SessionApi }) {
  const failed = api.data.sources.filter((s) => ["not_found", "error", "rate_limited"].includes(s.state));
  const anyOk = api.data.sources.some((s) => s.state === "ok");
  const firmo = ["total_employees", "locations", "growth_12m_pct"];
  const nothing = !anyOk && api.data.inputs.filter((i) => firmo.includes(i.field_key)).every((i) => i.value_num == null || i.origin === "manual");

  if (nothing && !api.clayPending) {
    return (
      <div className="rounded-card border border-dashed border-ink-muted/50 bg-card p-4 text-sm text-ink">
        <strong>No source had data for this company.</strong> <span className="text-ink-muted">Enter the numbers from the call: every field is editable.</span>
      </div>
    );
  }
  if (!failed.length && !api.clayTimedOut) return null;
  const parts = failed.map((s) => `${SOURCE_LABEL[s.source as ProviderSource]} (${s.state === "rate_limited" ? "limit reached" : s.state.replace("_", " ")})`);
  if (api.clayTimedOut) parts.push("Clay (no reply yet)");
  const limited = failed.some((s) => s.state === "rate_limited");
  return (
    <div className={cn("rounded-card border p-4 text-sm", limited ? "border-assumption/50 bg-assumption/5" : "border-line bg-card")}>
      <strong className="text-ink">Partial data.</strong>{" "}
      <span className="text-ink-muted">
        Missing from {parts.join(", ")}. We prefilled what the other sources had; empty fields are marked for you to fill.
        {limited && " Cached values stay usable until the limit resets."}
      </span>
    </div>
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
                  <Tip content={others.length ? others.map((o) => `${SOURCE_LABEL[o.source]}: ${formatValue(o.value_num, "pct")}`).join(" · ") : null}>
                    <p className="mt-0.5 font-heading text-lg font-bold text-ink tnum">{v == null ? "–" : fmt.pct(v, 2)}</p>
                  </Tip>
                  {k === "growth_12m_pct" ? (
                    <SourceBadge kind={api.drafts[k] !== undefined ? "manual" : api.data.inputs.find((i) => i.field_key === k)?.value_num == null ? "default" : api.data.inputs.find((i) => i.field_key === k)!.origin} className="mt-1" />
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
          Headcount growth over each window. The trend line shows them per year, oldest to newest. The 12-month figure sets hires planned.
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
        <Loader2 className="h-3 w-3 animate-spin" /> Clay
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

/** Tiny trend: 24 → 12 → 6 months (annualised), in TechJays blue. */
function GrowthTrend({ points }: { points: (number | null)[] }) {
  const vals = points.filter((p): p is number => p != null);
  if (vals.length < 2) return null;
  const w = 96, h = 36, pad = 4;
  const min = Math.min(0, ...vals), max = Math.max(...vals, 0.01);
  const xs = points.map((_, i) => pad + (i * (w - 2 * pad)) / (points.length - 1));
  const y = (v: number) => h - pad - ((v - min) / (max - min || 1)) * (h - 2 * pad);
  const pts = points.map((p, i) => (p == null ? null : `${xs[i]},${y(p)}`)).filter(Boolean).join(" ");
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-label="Growth trend: 24, 12 and 6 months" className="shrink-0">
      <line x1={pad} x2={w - pad} y1={y(0)} y2={y(0)} stroke="rgb(var(--line))" />
      <polyline points={pts} fill="none" stroke="rgb(var(--ink))" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
      {points.map((p, i) => (p == null ? null : <circle key={i} cx={xs[i]} cy={y(p)} r={2.5} fill="rgb(var(--ink))" />))}
    </svg>
  );
}

// ---------- Staff per department ---------------------------------------------

export function StaffTable({ api }: { api: SessionApi }) {
  const total = DEPARTMENTS.reduce((a, d) => a + (api.inputs[d.key] ?? 0), 0);
  const employees = api.inputs.total_employees;
  const steps = stepNumbers(api.result);

  return (
    <section className="card p-0 md:p-0">
      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1 p-4 pb-2">
        <span className="flex h-6 w-6 shrink-0 items-center justify-center self-center rounded-full bg-tj-navy text-xs font-bold text-white dark:bg-white dark:text-black">
          1
        </span>
        <h3 className="font-heading text-base font-extrabold text-ink">Staff per department</h3>
        <span className="text-xs text-ink-muted">from Apollo / Clay / MoltSets, no guessed percentages</span>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[420px] text-[13px]">
          <thead>
            <tr className="border-y border-line text-left text-xs text-ink-muted">
              <th className="px-4 py-1.5 font-medium">Department</th>
              <th className="px-2 py-1.5 text-right font-medium">Staff</th>
              <th className="px-4 py-1.5 font-medium">Used in</th>
            </tr>
          </thead>
          <tbody>
            {DEPARTMENTS.map((d) => {
              const ids = outputsForDept(d.key);
              const live = ids.filter((id) => steps[id]);
              const other = ids.filter((id) => !steps[id]);
              return (
                <tr key={d.key} className={cn("border-b border-line", live.length > 0 && "bg-blue-50/60 dark:bg-blue-950/20")}>
                  <td className="px-4 py-1 text-ink">{d.label}</td>
                  <td className="px-2 py-1">
                    <ValueField api={api} field={d.key} unit="count" compact dense />
                  </td>
                  <td className="px-4 py-1 text-xs leading-snug">
                    {live.map((id) => (
                      <p key={id} className="text-ink">
                        Step {steps[id]}: {stepTitle(id).toLowerCase()} ({id})
                      </p>
                    ))}
                    {other.length > 0 && <p className="text-ink-muted">Other areas ({other.join(", ")})</p>}
                  </td>
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr className="font-medium">
              <td className="px-4 py-2 text-ink">Total</td>
              <td className="num px-2 py-2 pr-8 text-ink">{fmt.int(total)}</td>
              <td className="px-4 py-2 text-xs text-ink-muted">
                {employees ? (
                  total === employees ? (
                    "Matches total employees"
                  ) : (
                    <>
                      {fmt.pct((total / employees) * 100, 0)} of {fmt.int(employees)} employees
                      {total > employees && <span className="ml-1 text-bad">: more than the company total</span>}
                    </>
                  )
                ) : (
                  "Total employees unknown"
                )}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
      <p className="px-4 pb-3 pt-2 text-[11px] text-ink-muted">
        Shaded rows feed the ticked areas. Estimating staff never comes from Apollo: the AE enters it.
      </p>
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

// ---------- Project, scenario, price ----------------------------------------

export function ControlsPanel({ api }: { api: SessionApi }) {
  const scenarios: Scenario[] = ["low", "base", "high"];
  const chosen = new Set(api.meta.areas);
  const toggle = (id: string) => {
    const next = USE_CASES.map((u) => u.id).filter((x) => (x === id ? !chosen.has(x) : chosen.has(x)));
    api.updateMeta({ areas: next });
  };
  return (
    <section className="card">
      <label className="block">
        <span className="section-label">Project name</span>
        <input
          key={api.data.session.project_name ?? ""}
          defaultValue={api.meta.projectName}
          placeholder="Name this project"
          maxLength={120}
          onBlur={(e) => {
            const v = e.currentTarget.value.trim();
            if (v !== api.meta.projectName) api.updateMeta({ projectName: v });
          }}
          onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
          className="mt-2 h-11 w-full rounded-btn border border-line bg-card px-3 text-sm font-semibold text-ink outline-none focus:border-accent focus:ring-2 focus:ring-accent/30"
        />
      </label>

      <div className="mt-5 flex flex-wrap items-baseline justify-between gap-2">
        <p className="section-label">What the project covers</p>
        <div className="flex gap-3 text-xs font-semibold">
          <button type="button" className="text-accent-ink hover:underline" onClick={() => api.updateMeta({ areas: USE_CASES.map((u) => u.id) })}>
            Select all
          </button>
          <button type="button" className="text-ink-muted hover:text-ink hover:underline" onClick={() => api.updateMeta({ areas: [] })}>
            Clear
          </button>
        </div>
      </div>
      <p className="mt-1 text-xs text-ink-muted">Only ticked areas count toward the savings.</p>
      <div className="mt-3 grid gap-2 sm:grid-cols-2" role="group" aria-label="What the project covers">
        {USE_CASES.map((u) => {
          const on = chosen.has(u.id);
          return (
            <button
              key={u.id}
              type="button"
              role="checkbox"
              aria-checked={on}
              onClick={() => toggle(u.id)}
              className={cn(
                "flex items-center gap-2.5 rounded-btn border px-3 py-2.5 text-left text-sm transition-colors",
                on ? "border-accent bg-accent/[0.06] ring-1 ring-accent" : "border-line hover:border-accent/60",
              )}
            >
              <span
                className={cn(
                  "flex h-4 w-4 shrink-0 items-center justify-center rounded border",
                  on ? "border-accent bg-accent text-black" : "border-ink-muted/50",
                )}
                aria-hidden
              >
                {on && <Check className="h-3 w-3" strokeWidth={3} />}
              </span>
              <span className="min-w-0">
                <span className="block font-semibold text-ink">{u.name}</span>
                <span className="block text-xs text-ink-muted">{DEPT_NAME[u.dept] ?? u.dept}</span>
              </span>
            </button>
          );
        })}
      </div>
      {chosen.size === 0 && <p className="mt-2 text-xs text-bad">Tick at least one area to see savings.</p>}

      <div className="mt-5 flex flex-wrap items-end gap-6">
        <div>
          <p className="section-label">Scenario</p>
          <div className="mt-2 inline-flex rounded-btn border border-line p-0.5" role="radiogroup" aria-label="Scenario">
            {scenarios.map((s) => (
              <button
                key={s}
                role="radio"
                aria-checked={api.meta.scenario === s}
                onClick={() => api.updateMeta({ scenario: s })}
                className={cn(
                  "h-8 rounded-[6px] px-4 text-sm capitalize",
                  api.meta.scenario === s ? "bg-tj-navy text-white dark:bg-white dark:text-black" : "text-ink-muted hover:text-ink",
                )}
              >
                {s}
              </button>
            ))}
          </div>
        </div>
        <PriceInput api={api} />
      </div>
    </section>
  );
}

function PriceInput({ api }: { api: SessionApi }) {
  return (
    <label className="block">
      <span className="section-label">TechJays price</span>
      <span className="relative mt-2 block">
        <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-ink-muted">$</span>
        <input
          key={api.data.session.price_usd ?? 0}
          inputMode="numeric"
          defaultValue={fmt.int(api.meta.price)}
          onFocus={(e) => {
            e.currentTarget.value = String(api.meta.price);
            e.currentTarget.select();
          }}
          onChange={(e) => {
            const n = Number(e.currentTarget.value.replace(/[$,\s]/g, ""));
            if (Number.isFinite(n) && n >= 0) api.updateMetaLocal({ price: n });
          }}
          onBlur={(e) => {
            const n = Number(e.currentTarget.value.replace(/[$,\s]/g, ""));
            if (Number.isFinite(n) && n >= 0) api.updateMeta({ price: n });
            e.currentTarget.value = fmt.int(Number.isFinite(n) ? n : api.meta.price);
          }}
          onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
          className="num h-9 w-36 rounded-btn border border-line bg-card pl-6 pr-2.5 text-sm text-ink outline-none focus:border-accent focus:ring-2 focus:ring-accent/30"
        />
      </span>
    </label>
  );
}
