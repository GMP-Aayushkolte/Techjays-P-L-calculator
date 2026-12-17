"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { SessionData } from "@/lib/session-data";
import { COUNTED_AREAS, calculate, resolveSettings, selectedAreas, type Inputs } from "@/lib/calculator";
import type { PitchKey, Scenario } from "@/lib/fields";

const STAFF_WAIT_MS = 8 * 60_000; // the staff count (Apollo + MoltSets + OpenAI) takes 1-5 minutes after a lookup
const CLAY_WAIT_MS = 45_000; // stop showing "loading" if Clay hasn't called back in 45 seconds
const POLL_MS = 5_000;
const STAFF_POLL_MS = 10_000;

/**
 * Dashboard state. Typing updates `drafts` straight away so the calculator
 * recomputes on every keystroke; the value is saved through edit_input when the
 * AE leaves the field. Pitch, scenario and price work the same way.
 */
export function useSession(initial: SessionData, pendingFromLookup: string[], offline = false) {
  const [data, setData] = useState(initial);
  const [drafts, setDrafts] = useState<Record<string, number | null>>({});
  const [meta, setMeta] = useState(metaOf(initial));
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const startedAt = useRef(Date.now());

  const apply = useCallback((d: SessionData) => {
    setData(d);
    setMeta(metaOf(d));
  }, []);

  const send = useCallback(
    async (body: Record<string, unknown>) => {
      // Local preview (development only): apply the change in the browser, nothing is saved.
      if (offline) {
        apply(applyLocally(data, body));
        return true;
      }
      setSaving(true);
      setError(null);
      try {
        const res = await fetch(`/api/sessions/${data.session.id}`, {
          method: "PATCH",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(body),
        });
        const json = await res.json();
        if (!res.ok) throw new Error(json.error ?? "Could not save.");
        apply(json as SessionData);
        return true;
      } catch (e) {
        setError((e as Error).message);
        return false;
      } finally {
        setSaving(false);
      }
    },
    [data, apply, offline],
  );

  const setDraft = (field: string, value: number | null) => setDrafts((d) => ({ ...d, [field]: value }));
  const clearDraft = (field: string) =>
    setDrafts((d) => {
      const rest = { ...d };
      delete rest[field];
      return rest;
    });

  const commit = async (field: string, value: number | null, note?: string | null) => {
    const current = data.inputs.find((i) => i.field_key === field);
    const noteChanged = note !== undefined && (note || null) !== (current?.note ?? null);
    if (current && current.value_num === value && !noteChanged) return clearDraft(field);
    await send({ action: "edit", field, value, note: note ?? current?.note ?? null });
    clearDraft(field);
  };
  const reset = async (field: string) => {
    await send({ action: "reset", field });
    clearDraft(field);
  };
  const updateMeta = async (
    patch: Partial<{
      pitch: PitchKey;
      scenario: Scenario;
      price: number;
      projectName: string;
      areas: string[];
      overrides: Record<string, number>;
    }>,
  ) => {
    setMeta((m) => ({ ...m, ...patch }));
    const { projectName, ...rest } = patch;
    await send({ action: "meta", ...rest, ...(projectName !== undefined && { project_name: projectName }) });
  };

  // Values used by the calculator: saved inputs overlaid with what the AE is typing.
  const inputs: Inputs = useMemo(() => {
    const base: Inputs = Object.fromEntries(data.inputs.map((i) => [i.field_key, i.value_num]));
    return { ...base, ...drafts };
  }, [data.inputs, drafts]);

  // Where each value came from; anything the AE is typing counts as their own (manual) number.
  const origins = useMemo(() => {
    const o: Record<string, string> = Object.fromEntries(data.inputs.map((i) => [i.field_key, i.origin]));
    for (const k of Object.keys(drafts)) o[k] = drafts[k] == null ? "default" : "manual";
    return o;
  }, [data.inputs, drafts]);

  const settings = useMemo(
    () => ({ ...resolveSettings(data.settings), ...meta.overrides }),
    [data.settings, meta.overrides],
  );

  /** Change one setting for this calculator only; null goes back to the default. */
  const setSetting = (key: string, value: number | null) => {
    const next = { ...meta.overrides };
    if (value == null) delete next[key];
    else next[key] = value;
    return updateMeta({ overrides: next });
  };
  const result = useMemo(
    // Every hours-saving area counts (B1, B3–B15), at the published (base) figures: the value is cost saved by AI.
    // There is no Techjays price in the calculator: it shows the cost of the work today and what AI saves.
    () => calculate({ inputs, origins, settings, areas: COUNTED_AREAS, scenario: "base", price: 0 }),
    [inputs, origins, settings],
  );

  /** Reloads the session from the server, unless the AE is mid-edit (their typing would be swapped out). */
  const reload = async () => {
    if (Object.keys(drafts).length) return;
    try {
      const res = await fetch(`/api/sessions/${data.session.id}`, { cache: "no-store" });
      if (res.ok) apply((await res.json()) as SessionData);
    } catch {
      // Offline for a moment: the next poll tries again.
    }
  };
  const openedAt = startedAt.current;

  // Clay answers through a callback after the lookup returns: poll until it lands.
  const clay = data.sources.find((s) => s.source === "clay");
  const lookupAt = data.lookupCreatedAt ? new Date(data.lookupCreatedAt).getTime() : 0;
  const clayArrived = !!clay?.fetched_at && new Date(clay.fetched_at).getTime() >= lookupAt - 1000;
  const [clayTimedOut, setClayTimedOut] = useState(false);
  const clayPending = pendingFromLookup.includes("clay") && !clayArrived && !clayTimedOut;

  usePoll(clayPending, POLL_MS, openedAt + CLAY_WAIT_MS, reload, () => setClayTimedOut(true));

  // The staff count and the people list land a few minutes after a lookup: poll until they do, so nobody
  // has to reload. "Arrived" = department counts saved at or after this lookup.
  const staffStamp = data.facts
    .filter((f) => f.field_key.startsWith("dept_") && f.source === "apollo")
    .reduce((m, f) => (f.fetched_at && f.fetched_at > m ? f.fetched_at : m), "");
  const staffArrived = !!staffStamp && new Date(staffStamp).getTime() >= lookupAt - 1000;
  const [staffTimedOut, setStaffTimedOut] = useState(false);
  const staffPending =
    !offline && lookupAt > 0 && Date.now() - lookupAt < STAFF_WAIT_MS && !staffArrived && !staffTimedOut;

  usePoll(staffPending, STAFF_POLL_MS, openedAt + STAFF_WAIT_MS, reload, () => setStaffTimedOut(true));

  const saveResult = async (action: "save" | "share") => {
    if (offline) {
      setError("Preview only: saving and the CXO summary need the real database.");
      return null;
    }
    setSaving(true);
    setError(null);
    try {
      // Make sure the last typed value is stored before the server recomputes.
      for (const [f, v] of Object.entries(drafts)) await commit(f, v);
      const res = await fetch(`/api/sessions/${data.session.id}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Could not save.");
      return json as { result_id: string; share_path: string };
    } catch (e) {
      setError((e as Error).message);
      return null;
    } finally {
      setSaving(false);
    }
  };

  return {
    data,
    apply,
    inputs,
    drafts,
    setDraft,
    commit,
    reset,
    meta,
    updateMeta,
    setSetting,
    settings,
    result,
    clayPending,
    staffPending,
    staffStamp,
    error,
    saving,
    saveResult,
  };
}

export type SessionApi = ReturnType<typeof useSession>;

/**
 * Calls `tick` every `everyMs` while `active`; past `deadline` (epoch ms) calls `onTimeout` instead.
 * The latest callbacks are read through a ref, so a re-render doesn't restart the timer.
 */
function usePoll(active: boolean, everyMs: number, deadline: number, tick: () => Promise<void>, onTimeout: () => void) {
  const latest = useRef({ tick, onTimeout });
  latest.current = { tick, onTimeout };
  useEffect(() => {
    if (!active) return;
    const t = setInterval(() => {
      if (Date.now() > deadline) latest.current.onTimeout();
      else void latest.current.tick();
    }, everyMs);
    return () => clearInterval(t);
  }, [active, everyMs, deadline]);
}

function metaOf(d: SessionData) {
  const s = d.session;
  return {
    pitch: s.pitch,
    scenario: s.scenario,
    price: s.price_usd ?? 0,
    projectName: s.project_name ?? "",
    // Older calculators have no areas yet: start from their pitch's rows.
    areas: selectedAreas(s.areas, s.pitch),
    overrides: s.overrides ?? {},
  };
}

/** The preview's stand-in for the server: the same change the API would make, in memory. */
function applyLocally(d: SessionData, body: Record<string, unknown>): SessionData {
  const now = new Date().toISOString();
  if (body.action === "edit" || body.action === "reset") {
    const field = String(body.field);
    const best = d.best.find((b) => b.field_key === field);
    const value = body.action === "edit" ? (body.value as number | null) : (best?.value_num ?? null);
    const origin = body.action === "edit" ? "manual" : (best?.source ?? "default");
    const row = {
      field_key: field,
      value_num: value,
      origin,
      note: null,
      updated_at: now,
      source_fetched_at: null,
      source_value: best?.value_num ?? null,
      differs_from_source: false,
    } as SessionData["inputs"][number];
    const inputs = d.inputs.some((i) => i.field_key === field)
      ? d.inputs.map((i) => (i.field_key === field ? { ...i, ...row } : i))
      : [...d.inputs, row];
    return { ...d, inputs };
  }
  const s = { ...d.session };
  if (body.price !== undefined) s.price_usd = Number(body.price);
  if (body.overrides !== undefined) s.overrides = body.overrides as Record<string, number>;
  if (body.areas !== undefined) s.areas = body.areas as string[];
  if (body.project_name !== undefined) s.project_name = (body.project_name as string) || null;
  return { ...d, session: s };
}
