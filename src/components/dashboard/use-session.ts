"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { SessionData } from "@/lib/session-data";
import { calculate, resolveSettings, type Inputs } from "@/lib/calculator";
import { withPeopleRates, type CountryMix } from "@/lib/regions";
import { inputTone, type InputTone } from "@/lib/tones";
import type { PeoplePage } from "@/app/api/sessions/[id]/people/route";
import { fullCountStamp, staffWaitMs } from "@/lib/staff-count";
import { PREVIEW_MIX, applyLocally } from "./preview-mode";

const CLAY_WAIT_MS = 45_000; // stop showing "loading" if Clay hasn't called back in 45 seconds
const POLL_MS = 5_000;
const STAFF_POLL_MS = 10_000;

/**
 * Dashboard state. Typing updates `drafts` straight away so the calculator
 * recomputes on every keystroke; the value is saved through edit_input when the
 * AE leaves the field.
 */
export function useSession(initial: SessionData, pendingFromLookup: string[], offline = false) {
  const [data, setData] = useState(initial);
  const [drafts, setDrafts] = useState<Record<string, number | null>>({});
  // Settings changed for this calculator only.
  const [overrides, setOverrides] = useState(initial.session.overrides);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  // Where the company's people work, which sets each team's cost per hour (see withPeopleRates).
  const [mix, setMix] = useState<CountryMix | null>(offline ? PREVIEW_MIX : null);
  const startedAt = useRef(Date.now());

  const apply = useCallback((d: SessionData) => {
    setData(d);
    setOverrides(d.session.overrides);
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
  const changeOverrides = (next: Record<string, number>) => {
    setOverrides(next);
    return send({ action: "meta", overrides: next });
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
    () => withPeopleRates(resolveSettings(data.settings), overrides, mix),
    [data.settings, overrides, mix],
  );

  /** Change one setting for this calculator only; null goes back to the default. */
  const setSetting = (key: string, value: number | null) => {
    const next = { ...overrides };
    if (value == null) delete next[key];
    else next[key] = value;
    return changeOverrides(next);
  };
  const result = useMemo(() => calculate({ inputs, origins, settings }), [inputs, origins, settings]);

  /** Colour of an input: where its value came from. What the AE is typing counts as theirs. */
  const tone = (field: string): InputTone => inputTone(origins[field], inputs[field]);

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
  const lookupAt = data.lookupCreatedAt ? new Date(data.lookupCreatedAt).getTime() : 0;
  const clayArrived = !!data.clayFetchedAt && new Date(data.clayFetchedAt).getTime() >= lookupAt - 1000;
  const [clayTimedOut, setClayTimedOut] = useState(false);
  const clayPending = pendingFromLookup.includes("clay") && !clayArrived && !clayTimedOut;

  usePoll(clayPending, POLL_MS, openedAt + CLAY_WAIT_MS, reload, () => setClayTimedOut(true));

  // The staff count and the people list land a few minutes after a lookup: poll until they do, so nobody
  // has to reload. "Arrived" = the full count (not the quick department totals) saved at or after this lookup.
  const staffStamp = fullCountStamp(data.facts);
  // A count the AE started from the people list is waited for like a new lookup.
  const [countAt, setCountAt] = useState(0);
  const countFrom = Math.max(lookupAt, countAt);
  const startCount = async () => {
    setError(null);
    const res = await fetch(`/api/sessions/${data.session.id}/count`, { method: "POST" }).catch(() => null);
    if (res?.ok) {
      setCountAt(Date.now());
      setStaffTimedOut(false);
    } else setError("The people count could not start. Try again in a minute.");
  };
  const staffWait = staffWaitMs(inputs.total_employees, !!staffStamp);
  const staffArrived = !!staffStamp && new Date(staffStamp).getTime() >= countFrom - 1000;
  const [staffTimedOut, setStaffTimedOut] = useState(false);
  const staffPending =
    !offline && countFrom > 0 && Date.now() - countFrom < staffWait && !staffArrived && !staffTimedOut;

  usePoll(staffPending, STAFF_POLL_MS, Math.max(openedAt, countAt) + staffWait, reload, () => setStaffTimedOut(true));

  // People by country, read again when a new staff count lands. MoltSets' country totals land a minute or two
  // after a fresh lookup, so while they are missing it is asked again a few times.
  const sessionId = data.session.id;
  useEffect(() => {
    if (offline) return;
    let live = true;
    let tries = 0;
    let t: ReturnType<typeof setTimeout> | undefined;
    const load = () =>
      fetch(`/api/sessions/${sessionId}/people?limit=1`, { cache: "no-store" })
        .then((r) => (r.ok ? (r.json() as Promise<PeoplePage>) : null))
        .then((p) => {
          if (!live) return;
          if (p) setMix({ countries: p.countries ?? {}, companyCountries: p.companyCountries ?? {} });
          const fresh = lookupAt > 0 && Date.now() - lookupAt < staffWait;
          if (fresh && !Object.keys(p?.companyCountries ?? {}).length && ++tries < 6) t = setTimeout(load, 45_000);
        })
        .catch(() => {});
    load();
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [sessionId, offline, staffStamp, staffWait, lookupAt]);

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
      return json as { share_path: string };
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
    tone,
    overrides,
    changeOverrides,
    setSetting,
    result,
    clayPending,
    staffPending,
    startCount,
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
