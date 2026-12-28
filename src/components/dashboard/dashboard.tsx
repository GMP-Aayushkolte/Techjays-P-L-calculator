"use client";
import { useCallback, useEffect, useState } from "react";
import { flushSync } from "react-dom";
import { useRouter } from "next/navigation";
import { CXO_OPENING, CXO_READY } from "@/components/cxo/cxo-opening";
import { rise } from "@/components/motion/motion";
import { Reveal } from "@/components/motion/reveal";
import { Sheet } from "@/components/ui/sheet";
import { DEPARTMENTS } from "@/lib/fields";
import type { SessionData } from "@/lib/session-data";
import type { StaffTone } from "@/lib/tones";
import { cn } from "@/lib/utils";
import { CalcHeader, FactTiles, SectionTitle } from "./calc-header";
import { CalculationView } from "./calculation-view";
import { DiscoveryPanel, FirmographicsPanel } from "./call-inputs";
import { EditContext, type Editor } from "./chip";
import { CompanyBar } from "./company-bar";
import { CredibilityPanel } from "./credibility-panel";
import { EditHistory } from "./edit-history";
import { GuidedTour } from "./guided-tour";
import { Legend } from "./legend";
import { ReturnOverview } from "./return-overview";
import { SharePanel } from "./share-panel";
import { StaffTable } from "./staff-table";
import { useSession } from "./use-session";

type View = "overview" | "calculation";
type Panel = "call" | "share" | "history";

/** The AE's calculator for one company: the overview, the Calculation view and the side sheets. */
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
  const [panel, setPanel] = useState<Panel | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  // Two views of one calculator: the overview, and the full Calculation (#calculation, so Back works).
  const [view, setView] = useState<View>("overview");
  useEffect(() => {
    const sync = () => setView(window.location.hash === "#calculation" ? "calculation" : "overview");
    sync();
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, []);
  const go = useCallback((next: View) => {
    const apply = () => {
      flushSync(() => setView(next));
      window.scrollTo({ top: 0 });
    };
    const url = next === "calculation" ? "#calculation" : window.location.pathname + window.location.search;
    if (next === "calculation") window.history.pushState(null, "", url);
    else if (window.location.hash === "#calculation") window.history.replaceState(null, "", url);
    // A cross-fade between the views where the browser has it; an instant switch elsewhere.
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if ("startViewTransition" in document && !reduce) document.startViewTransition(apply);
    else apply();
  }, []);

  // Every input chip in the steps can be clicked and changed.
  const editor: Editor = {
    setSetting: (key, v) => api.setSetting(key, v),
    setInput: (field, v) => api.commit(field, v),
    overridden: new Set(Object.keys(api.overrides)),
  };
  const changed = Object.keys(api.overrides).length;
  const staffTone: StaffTone = Object.fromEntries(DEPARTMENTS.map(({ key }) => [key, api.tone(key)]));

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

  async function save(action: "save" | "share") {
    // Open the tab now, while the click still counts, so the browser doesn't block it. It plays the Techjays
    // mark animation until the summary is saved (see CxoOpening).
    const tab = action === "share" ? window.open("/cxo-opening", "_blank") : null;
    const r = await api.saveResult(action);
    if (!r) {
      tab?.close();
      return;
    }
    if (action === "share") {
      const url = `${window.location.origin}${r.share_path}`;
      if (tab) handOff(tab, r.share_path);
      try {
        await navigator.clipboard.writeText(url);
        setNotice("CXO summary saved and opened. Link copied to the clipboard.");
      } catch {
        setNotice(`CXO summary saved: ${url}`);
      }
    } else setNotice("Snapshot saved.");
  }

  const undo = (
    <>
      Click any coloured number to change it for this prospect; clear it to go back to the default.
      {changed > 0 && (
        <>
          {" "}
          <button
            type="button"
            className="font-semibold text-accent-ink hover:underline"
            onClick={() => api.changeOverrides({})}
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
          onHistory={() => setPanel("history")}
          onSave={() => save("save")}
          onProspect={() => setPanel("share")}
          onShare={() => save("share")}
        />
        {(api.error || notice) && (
          <p role="status" className={cn("animate-rise text-sm", api.error ? "text-bad" : "text-ink")}>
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
            <CalculationView api={api} staffTone={staffTone} onBack={() => go("overview")} undo={undo} />
          </div>
        ) : (
          <>
            <Reveal className="space-y-3">
              <SectionTitle
                title="Starting facts"
                note="What the case is built on. Dark outline comes from the company data or the AE; orange is an assumption to confirm."
              />
              <div data-tour="facts">
                <FactTiles api={api} />
              </div>
            </Reveal>

            <Reveal className="space-y-3">
              <SectionTitle
                title="Inputs and sources"
                note="Where the staff numbers come from. Every source is in the Calculation view."
              />
              <StaffTable api={api} preview={preview} />
            </Reveal>

            <Reveal className="space-y-3">
              <SectionTitle title="What you're spending at the moment" note={undo} />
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
        open={panel === "share"}
        onOpenChange={(o) => setPanel(o ? "share" : null)}
        title="Share with prospect"
        description="A private link that opens only this company's calculator and CXO summary, with no sign-in."
      >
        <SharePanel api={api} />
      </Sheet>

      <Sheet
        open={panel === "history"}
        onOpenChange={(o) => setPanel(o ? "history" : null)}
        title="Edit history"
        description="Every change to this calculator, newest first."
      >
        <EditHistory edits={api.data.edits} />
      </Sheet>
    </div>
  );
}

/**
 * Gives the opening tab its summary link: now, and again whenever the tab says it has loaded (a message sent
 * before its page loads is lost), for a minute.
 */
function handOff(tab: Window, path: string) {
  const send = () => tab.postMessage({ type: CXO_READY, url: path }, window.location.origin);
  send();
  const onMessage = (e: MessageEvent) => {
    if (e.source === tab && (e.data as { type?: string } | null)?.type === CXO_OPENING) send();
  };
  window.addEventListener("message", onMessage);
  setTimeout(() => window.removeEventListener("message", onMessage), 60_000);
}
