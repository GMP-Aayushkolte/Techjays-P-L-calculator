"use client";
import { useEffect } from "react";

type Ids = { session_id?: string; result_id?: string };

/** Visitors who ask not to be tracked (Do Not Track or Global Privacy Control) send nothing. */
function optedOut(): boolean {
  const n = navigator as Navigator & { globalPrivacyControl?: boolean };
  return n.globalPrivacyControl === true || n.doNotTrack === "1";
}

/** Sends one usage event to /api/events. Cookieless, fire and forget; see the privacy notice. */
export function track(event: string, ids: Ids, extra?: { ms?: number; label?: string }) {
  if (typeof window === "undefined" || optedOut()) return;
  const body = JSON.stringify({ event, ...ids, ...extra });
  if (!navigator.sendBeacon?.("/api/events", new Blob([body], { type: "application/json" })))
    fetch("/api/events", {
      method: "POST",
      body,
      headers: { "content-type": "application/json" },
      keepalive: true,
    }).catch(() => {});
}

/** Records that a page was opened, and the time it was visible, sent whenever the tab is hidden or closed. */
export function usePageTracking(openEvent: string, ids: Ids, enabled = true) {
  const key = ids.session_id ?? ids.result_id;
  useEffect(() => {
    if (!enabled || !key) return;
    track(openEvent, ids);
    let since = document.visibilityState === "visible" ? Date.now() : 0;
    const flush = () => {
      if (since) track("time_spent", ids, { ms: Date.now() - since, label: openEvent });
      since = 0;
    };
    const onVisibility = () => (document.visibilityState === "hidden" ? flush() : (since = Date.now()));
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", flush);
    return () => {
      flush();
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", flush);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one open per page and id
  }, [openEvent, key, enabled]);
}

/** For server-rendered pages: mounts the tracking hook and renders nothing. */
export function PageTracker({ event, resultId }: { event: string; resultId: string }) {
  usePageTracking(event, { result_id: resultId });
  return null;
}
