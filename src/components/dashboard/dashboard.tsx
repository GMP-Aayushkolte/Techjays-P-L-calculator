"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, History, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/sheet";
import { SourceBadge } from "@/components/source-badge";
import { DEPARTMENTS, FIELD_LABEL } from "@/lib/fields";
import { timeAgo } from "@/lib/utils";

const num = (v: number | null) => (v == null ? "empty" : v.toLocaleString("en-US", { maximumFractionDigits: 2 }));
import type { SessionData } from "@/lib/session-data";
import { useSession } from "./use-session";
import { ControlsPanel, DataBanners, DiscoveryPanel, FirmographicsPanel, HeaderCard, StaffTable } from "./inputs-panels";
import {
  AreaSteps,
  CostPerEmployeeStep,
  Footnotes,
  PctSources,
  PnlStep,
  ResultCards,
  RoiStep,
  inputTone,
  staffSummary,
  type Tone,
} from "./outcomes-panels";
import { CalcHeader } from "./calc-header";

export function Dashboard({ initial, pending }: { initial: SessionData; pending: string[] }) {
  const router = useRouter();
  const api = useSession(initial, pending);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const settingsMap: Record<string, number> = { ...api.settings };
  const stepCount = api.result.rows.filter((r) => r.inPitch).length;
  const staffTone: Record<string, Tone> = Object.fromEntries(
    DEPARTMENTS.map(({ key }) => {
      if (api.drafts[key] !== undefined) return [key, api.drafts[key] == null ? "missing" : "ae"];
      const i = api.data.inputs.find((x) => x.field_key === key);
      return [key, inputTone(i?.origin, i?.value_num)];
    }),
  );

  async function refresh() {
    const domain = api.data.company.domain;
    if (!domain) return;
    setRefreshing(true);
    setNotice(null);
    const res = await fetch("/api/lookup", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ input: domain, choose_domain: domain, force_refresh: true }),
    });
    const data = await res.json().catch(() => ({}));
    setRefreshing(false);
    if (data.status === "done") {
      const q = data.pending_sources?.length ? `?pending=${data.pending_sources.join(",")}` : "";
      if (data.session_id === api.data.session.id) {
        const fresh = await fetch(`/api/sessions/${api.data.session.id}`, { cache: "no-store" });
        if (fresh.ok) api.apply(await fresh.json());
        router.replace(`/sessions/${data.session_id}${q}`);
        router.refresh();
      } else router.push(`/sessions/${data.session_id}${q}`);
    } else {
      setNotice(data.message ?? "Refresh failed. The data on screen is still usable.");
    }
  }

  async function save(action: "save" | "share") {
    const r = await api.saveResult(action);
    if (!r) return;
    if (action === "share") {
      const url = `${window.location.origin}${r.share_path}`;
      try {
        await navigator.clipboard.writeText(url);
        setNotice("Business case saved. Share link copied to the clipboard.");
      } catch {
        setNotice(`Business case saved: ${url}`);
      }
    } else setNotice("Snapshot saved.");
  }

  return (
    <div className="space-y-6">
      <HeaderCard api={api} onRefresh={refresh} refreshing={refreshing} />
      <DataBanners api={api} />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-ink-muted">
          {api.data.session.name} · {api.data.session.status === "shared" ? "Shared (frozen)" : "Draft"} · updated {timeAgo(api.data.session.updated_at)}
          {api.saving && " · saving…"}
        </p>
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="sm" onClick={() => setHistoryOpen(true)}>
            <History className="h-4 w-4" /> Edit history ({api.data.edits.length})
          </Button>
          <Button variant="outline" size="sm" onClick={() => save("save")} disabled={api.saving}>
            <Save className="h-4 w-4" /> Save
          </Button>
          <button className="link-arrow" onClick={() => save("share")} disabled={api.saving}>
            Share business case <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>
      {(api.error || notice) && (
        <p role="status" className={api.error ? "text-sm text-bad" : "text-sm text-ink"}>
          {api.error ?? notice}
        </p>
      )}

      <CalcHeader api={api} />

      {/* Laptop: inputs and sources left, the calculation steps right. */}
      <div className="grid gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <div className="space-y-6">
          <StaffTable api={api} />
          <PctSources settings={settingsMap} company={api.data.company.name} />
          <ControlsPanel api={api} />
          <DiscoveryPanel api={api} />
          <FirmographicsPanel api={api} />
        </div>
        <div className="space-y-6">
          <AreaSteps r={api.result} staffTone={staffTone} scenario={api.meta.scenario} />
          {stepCount > 0 && (
            <>
              <PnlStep r={api.result} n={stepCount + 2} />
              <RoiStep r={api.result} n={stepCount + 3} />
            </>
          )}
          <CostPerEmployeeStep r={api.result} n={stepCount > 0 ? stepCount + 4 : 2} />
        </div>
      </div>

      <ResultCards r={api.result} />
      <Footnotes r={api.result} company={api.data.company.name} staffLine={staffSummary(api.inputs)} />

      <Sheet open={historyOpen} onOpenChange={setHistoryOpen} title="Edit history" description="Every change to this calculator, newest first.">
        {api.data.edits.length === 0 ? (
          <p className="text-sm text-ink-muted">No edits yet.</p>
        ) : (
          <ol className="space-y-4">
            {api.data.edits.map((e) => (
              <li key={e.id} className="border-b border-line pb-4 last:border-0">
                <p className="font-medium text-ink">{FIELD_LABEL[e.field_key] ?? e.field_key}</p>
                <p className="mt-1 flex flex-wrap items-center gap-2 text-sm tnum">
                  <span className="text-ink-muted line-through decoration-ink-muted/50">{num(e.old_value)}</span>
                  {e.old_origin && <SourceBadge kind={e.old_origin} />}
                  <ArrowRight className="h-3.5 w-3.5 text-ink-muted" />
                  <span className="font-semibold text-ink">{num(e.new_value)}</span>
                </p>
                {e.note && <p className="mt-1 text-sm text-ink">“{e.note}”</p>}
                <p className="mt-1 text-xs text-ink-muted">
                  {e.editor?.full_name || e.editor?.email || "Unknown"} · {new Date(e.edited_at).toLocaleString()}
                </p>
              </li>
            ))}
          </ol>
        )}
      </Sheet>
    </div>
  );
}
