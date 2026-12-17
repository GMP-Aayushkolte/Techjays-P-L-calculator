"use client";
import { rise } from "@/components/motion/motion";
import { Reveal } from "@/components/motion/reveal";
import { cn } from "@/lib/utils";
import { useCallback, useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { useRouter } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { Sheet } from "@/components/ui/sheet";
import { SourceBadge } from "./source-badge";
import { RegionSelect } from "./region-select";
import { GuidedTour } from "./guided-tour";
import { CXO_FAILED, CXO_OPENING, CXO_READY, CXO_RETRY } from "@/components/cxo/cxo-opening";
import { DEPARTMENTS, FIELD_LABEL } from "@/lib/fields";

const num = (v: number | null) => (v == null ? "empty" : v.toLocaleString("en-US", { maximumFractionDigits: 2 }));
import type { SessionData } from "@/lib/session-data";
import { useSession } from "./use-session";
import { CompanyBar, DiscoveryPanel, FirmographicsPanel, StaffTable } from "./inputs-panels";
import {
  EditContext,
  type Editor,
  Legend,
  CredibilityPanel,
  ReturnOverview,
  inputTone,
  type Tone,
} from "./outcomes-panels";
import { CalculationView } from "./calculation-view";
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
  // Two views of one calculator: the overview, and the full Calculation (#calculation, so Back works).
  const [view, setView] = useState<"overview" | "calculation">("overview");
  useEffect(() => {
    const sync = () => setView(window.location.hash === "#calculation" ? "calculation" : "overview");
    sync();
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, []);
  const go = useCallback((next: "overview" | "calculation") => {
    const apply = () => {
      flushSync(() => setView(next));
      window.scrollTo({ top: 0 });
    };
    const url = next === "calculation" ? "#calculation" : window.location.pathname + window.location.search;
    if (next === "calculation") window.history.pushState(null, "", url);
    else if (window.location.hash === "#calculation") window.history.replaceState(null, "", url);
    // A cross-fade between the views where the browser has it; an instant switch elsewhere.
    const doc = document as Document & { startViewTransition?: (cb: () => void) => unknown };
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (doc.startViewTransition && !reduce) doc.startViewTransition(apply);
    else apply();
  }, []);

  // Every input chip in the steps can be clicked and changed.
  const editor: Editor = {
    setSetting: (key, v) => api.setSetting(key, v),
    setInput: (field, v) => api.commit(field, v),
    overridden: new Set(Object.keys(api.meta.overrides)),
  };
  const changed = Object.keys(api.meta.overrides).length;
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
      body: JSON.stringify({
        input: domain,
        choose_domain: domain,
        force_refresh: true,
      }),
    });
    const data = await res.json().catch(() => ({}));
    setRefreshing(false);
    if (data.status === "done") {
      const q = data.pending_sources?.length ? `?pending=${data.pending_sources.join(",")}` : "";
      if (data.session_id === api.data.session.id) {
        const fresh = await fetch(`/api/sessions/${api.data.session.id}`, {
          cache: "no-store",
        });
        if (fresh.ok) api.apply(await fresh.json());
        router.replace(`/sessions/${data.session_id}${q}`);
        router.refresh();
      } else router.push(`/sessions/${data.session_id}${q}`);
    } else {
      setNotice(data.message ?? "Refresh failed. The data on screen is still usable.");
    }
  }

  // The tab "Open CXO summary" opened, so its "Try again" can run the save again (see CxoOpeningLayer).
  const cxoTab = useRef<Window | null>(null);

  async function save(action: "save" | "share") {
    if (action === "share") {
      // Open the tab now, while the click still counts, so the browser doesn't block it. It plays the
      // opening animation until the summary is saved, then shows it.
      cxoTab.current = window.open("/cxo-opening", "_blank");
      return share(cxoTab.current);
    }
    if (await api.saveResult(action)) setNotice("Snapshot saved.");
  }

  async function share(tab: Window | null) {
    const r = await api.saveResult("share");
    if (!r) {
      if (tab) tellTab(tab, { type: CXO_FAILED, message: "Your inputs in the calculator are safe." });
      return;
    }
    const url = `${window.location.origin}${r.share_path}`;
    if (tab) tellTab(tab, { type: CXO_READY, url: r.share_path });
    try {
      await navigator.clipboard.writeText(url);
      setNotice("CXO summary saved and opened. Link copied to the clipboard.");
    } catch {
      setNotice(`CXO summary saved: ${url}`);
    }
  }

  const shareRef = useRef(share);
  shareRef.current = share;
  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      const tab = cxoTab.current;
      if (e.origin !== window.location.origin || !tab || e.source !== tab) return;
      if ((e.data as { type?: string } | null)?.type === CXO_RETRY) void shareRef.current(tab);
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  const undo = (
    <>
      Click any coloured number to change it for this prospect; clear it to go back to the default.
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
  );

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
          <p role="status" className={cn("animate-rise", api.error ? "text-sm text-bad" : "text-sm text-ink")}>
            {api.error ?? notice}
          </p>
        )}
      </div>

      {view === "overview" && (
        <section className="space-y-4">
          <div {...rise(1)}>
            <CalcHeader api={api} />
          </div>
          <CredibilityPanel r={api.result} />
        </section>
      )}

      {view === "overview" && <GuidedTour />}

      <EditContext.Provider value={editor}>
        {view === "calculation" ? (
          <div className="animate-rise">
            <CalculationView
              api={api}
              staffTone={staffTone}
              onBack={() => go("overview")}
              onShare={() => save("share")}
              undo={undo}
            />
          </div>
        ) : (
          <>
            <Reveal as="section" className="space-y-3">
              <SectionTitle
                title="Starting facts"
                note="What the case is built on. Dark outline comes from the company data or the AE; orange is an assumption to confirm."
              />
              <div data-tour="facts">
                <FactTiles api={api} />
              </div>
            </Reveal>

            <Reveal as="section" className="space-y-3">
              <SectionTitle
                title="Inputs and sources"
                note="Where the staff numbers come from. Every source is in the Calculation view."
              />
              <StaffTable api={api} />
            </Reveal>

            <Reveal as="section" className="space-y-3">
              <SectionTitle title="What you're spending at the moment" note={undo} />
              <RegionSelect api={api} />
              <Legend />
              <ReturnOverview r={api.result} staffTone={staffTone} onOpen={() => go("calculation")} />
            </Reveal>
          </>
        )}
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

let stopTelling: (() => void) | null = null;

/**
 * Tells the opening tab how the save went: now, and again whenever the tab says it has loaded (a message sent
 * before its page loads is lost), for a minute. A newer message replaces the older one.
 */
function tellTab(tab: Window, message: { type: string; url?: string; message?: string }) {
  stopTelling?.();
  const send = () => tab.postMessage(message, window.location.origin);
  send();
  const onMessage = (e: MessageEvent) => {
    if (e.source === tab && (e.data as { type?: string } | null)?.type === CXO_OPENING) send();
  };
  window.addEventListener("message", onMessage);
  const t = setTimeout(() => stopTelling?.(), 60_000);
  stopTelling = () => {
    window.removeEventListener("message", onMessage);
    clearTimeout(t);
    stopTelling = null;
  };
}
