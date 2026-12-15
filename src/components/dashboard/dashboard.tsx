"use client";
import { rise } from "@/components/motion/motion";
import { Reveal } from "@/components/motion/reveal";
import { cn } from "@/lib/utils";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { Sheet } from "@/components/ui/sheet";
import { SourceBadge } from "@/components/source-badge";
import { DEPARTMENTS, FIELD_LABEL } from "@/lib/fields";

const num = (v: number | null) =>
  v == null ? "empty" : v.toLocaleString("en-US", { maximumFractionDigits: 2 });
import type { SessionData } from "@/lib/session-data";
import { useSession } from "./use-session";
import {
  CompanyBar,
  DiscoveryPanel,
  FirmographicsPanel,
  StaffTable,
} from "./inputs-panels";
import {
  CalcSteps,
  CostPerEmployeeStep,
  EditContext,
  type Editor,
  Footnotes,
  Legend,
  PctSources,
  ResultStrip,
  CredibilityPanel,
  inputTone,
  staffSummary,
  type Tone,
} from "./outcomes-panels";
import { CalcHeader, FactTiles, SectionTitle } from "./calc-header";

export function Dashboard({
  initial,
  pending,
  preview = false,
}: {
  initial: SessionData;
  pending: string[];
  /** Local development preview: sample data, nothing is saved. */
  preview?: boolean;
}) {
  const router = useRouter();
  const api = useSession(initial, pending, preview);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [panel, setPanel] = useState<"call" | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const settingsMap: Record<string, number> = { ...api.settings };
  // Every input chip in the steps can be clicked and changed.
  const editor: Editor = {
    setSetting: (key, v) => api.setSetting(key, v),
    setInput: (field, v) => api.commit(field, v),
    setPrice: (v) => api.updateMeta({ price: v }),
    overridden: new Set(Object.keys(api.meta.overrides)),
  };
  const changed = Object.keys(api.meta.overrides).length;
  const staffTone: Record<string, Tone> = Object.fromEntries(
    DEPARTMENTS.map(({ key }) => {
      if (api.drafts[key] !== undefined)
        return [key, api.drafts[key] == null ? "missing" : "ae"];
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
      body: JSON.stringify({
        input: domain,
        choose_domain: domain,
        force_refresh: true,
      }),
    });
    const data = await res.json().catch(() => ({}));
    setRefreshing(false);
    if (data.status === "done") {
      const q = data.pending_sources?.length
        ? `?pending=${data.pending_sources.join(",")}`
        : "";
      if (data.session_id === api.data.session.id) {
        const fresh = await fetch(`/api/sessions/${api.data.session.id}`, {
          cache: "no-store",
        });
        if (fresh.ok) api.apply(await fresh.json());
        router.replace(`/sessions/${data.session_id}${q}`);
        router.refresh();
      } else router.push(`/sessions/${data.session_id}${q}`);
    } else {
      setNotice(
        data.message ?? "Refresh failed. The data on screen is still usable.",
      );
    }
  }

  async function save(action: "save" | "share") {
    // Open the tab now, while the click still counts, so the browser doesn't block it.
    const tab = action === "share" ? window.open("", "_blank") : null;
    const r = await api.saveResult(action);
    if (!r) {
      tab?.close();
      return;
    }
    if (action === "share") {
      const url = `${window.location.origin}${r.share_path}`;
      if (tab) tab.location.href = url;
      try {
        await navigator.clipboard.writeText(url);
        setNotice("CXO summary saved and opened. Link copied to the clipboard.");
      } catch {
        setNotice(`CXO summary saved: ${url}`);
      }
    } else setNotice("Snapshot saved.");
  }

  return (
    <div className="space-y-8">
      <div className="animate-rise space-y-3">
        <CompanyBar
          api={api}
          onRefresh={refresh}
          refreshing={refreshing}
          onCall={() => setPanel("call")}
          onHistory={() => setHistoryOpen(true)}
          onSave={() => save("save")}
          onShare={() => save("share")}
        />
        {(api.error || notice) && (
          <p
            role="status"
            className={cn("animate-rise", api.error ? "text-sm text-bad" : "text-sm text-ink")}
          >
            {api.error ?? notice}
          </p>
        )}
      </div>

      <section className="space-y-4">
        <div {...rise(1)}>
          <CalcHeader api={api} />
        </div>
        <ResultStrip r={api.result} />
        <CredibilityPanel r={api.result} />
      </section>

      <EditContext.Provider value={editor}>
        <Reveal as="section" className="space-y-3">
          <SectionTitle
            title="Starting facts"
            note="What the case is built on. Dark outline comes from the company data or the AE; orange is an assumption to confirm."
          />
          <FactTiles api={api} />
        </Reveal>

        <Reveal as="section" className="space-y-3">
          <SectionTitle
            title="How the return is calculated"
            note={
              <>
                Click any coloured number to change it for this prospect;
                clear it to go back to the default.
                {changed > 0 && (
                  <>
                    {" "}
                    <button
                      type="button"
                      className="font-semibold text-accent-ink hover:underline"
                      onClick={() => api.updateMeta({ overrides: {} })}
                    >
                      Undo {changed} changed {changed === 1 ? "value" : "values"}
                    </button>
                  </>
                )}
              </>
            }
          />
          <Legend />
          <CalcSteps
            r={api.result}
            staffTone={staffTone}
            scenario={api.meta.scenario}
            hoursOnly
          />
        </Reveal>

        <Reveal as="section" className="space-y-3">
          <SectionTitle
            title="Inputs and sources"
            note="Where every number comes from."
          />
          <div className="grid items-start gap-4 xl:grid-cols-2">
            <StaffTable api={api} />
            <PctSources
              settings={settingsMap}
              company={api.data.company.name}
            />
          </div>
          <CostPerEmployeeStep r={api.result} />
          <Footnotes
            r={api.result}
            company={api.data.company.name}
            staffLine={staffSummary(api.inputs)}
          />
        </Reveal>
      </EditContext.Provider>

      <Sheet
        open={panel === "call"}
        onOpenChange={(o) => setPanel(o ? "call" : null)}
        title="Call inputs and company facts"
        description="Numbers from the call replace the matching assumptions. Company facts are filled in from the lookup; any can be edited."
      >
        <div className="space-y-4">
          <DiscoveryPanel api={api} />
          <FirmographicsPanel api={api} />
        </div>
      </Sheet>

      <Sheet
        open={historyOpen}
        onOpenChange={setHistoryOpen}
        title="Edit history"
        description="Every change to this calculator, newest first."
      >
        {api.data.edits.length === 0 ? (
          <p className="text-sm text-ink-muted">No edits yet.</p>
        ) : (
          <ol className="space-y-4">
            {api.data.edits.map((e) => (
              <li
                key={e.id}
                className="border-b border-line pb-4 last:border-0"
              >
                <p className="font-medium text-ink">
                  {FIELD_LABEL[e.field_key] ?? e.field_key}
                </p>
                <p className="mt-1 flex flex-wrap items-center gap-2 text-sm tnum">
                  <span className="text-ink-muted line-through decoration-ink-muted/50">
                    {num(e.old_value)}
                  </span>
                  {e.old_origin && <SourceBadge kind={e.old_origin} />}
                  <ArrowRight className="h-3.5 w-3.5 text-ink-muted" />
                  <span className="font-semibold text-ink">
                    {num(e.new_value)}
                  </span>
                </p>
                {e.note && <p className="mt-1 text-sm text-ink">“{e.note}”</p>}
                <p className="mt-1 text-xs text-ink-muted">
                  {e.editor?.full_name || e.editor?.email || "Unknown"} ·{" "}
                  {new Date(e.edited_at).toLocaleString()}
                </p>
              </li>
            ))}
          </ol>
        )}
      </Sheet>
    </div>
  );
}
