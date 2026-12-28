"use client";
import { useMemo, useRef, useState } from "react";
import { Compass } from "lucide-react";
import { CxoDeck } from "@/components/cxo/cxo-deck";
import { EditContext, type Editor } from "@/components/dashboard/chip";
import { GuidedTour, startTour, type TourStep } from "@/components/dashboard/guided-tour";
import { HoursTable } from "@/components/dashboard/hours-table";
import { Legend } from "@/components/dashboard/legend";
import {
  NO_EDITS,
  canEdit,
  editProblem,
  prospectResult,
  type ProspectBase,
  type ProspectEdits,
} from "@/lib/prospect-case";
import type { StaffTone } from "@/lib/tones";
import { ShareBar } from "./share-bar";
import { ProspectTabs } from "./prospect-tabs";

const TOUR: TourStep[] = [
  {
    target: "colours",
    title: "Where each number comes from",
    text: "The colour of a number shows its source: your company data, a public fact or an assumption to confirm with you.",
  },
  {
    target: "row",
    title: "One area of work, start to finish",
    text: "Read it left to right: the hours this work takes today, what it costs you, and what AI could save each year.",
  },
  {
    target: "edit",
    title: "Make it match your company",
    text: "Click a staff number, a time on task or a cost per hour, and type your own. Your changes are saved to this link, where your Techjays contact can see them.",
  },
  {
    target: "total",
    showEnd: true,
    title: "Your total for the year",
    text: "Every area added up: hours and cost today, then what AI could save. It updates with every change you make.",
  },
  {
    target: "tab-summary",
    title: "Your CXO summary",
    text: "The same numbers as a short business case, ready to share with your leadership or save as a PDF.",
  },
];
const TOUR_FINISH = {
  label: "Open CXO summary",
  run: () => document.getElementById("tab-summary")?.click(),
};

type Saving = { state: "idle" | "saving" | "saved" } | { state: "failed"; message: string };

/** The prospect's calculator and CXO summary. Changing a number updates both and saves to this link's own copy. */
export function ProspectCase({
  token,
  company,
  base,
  staffTone,
  initialEdits,
}: {
  token: string;
  company: { name: string; domain: string | null; logoUrl: string | null };
  base: ProspectBase;
  staffTone: StaffTone;
  initialEdits: ProspectEdits;
}) {
  const [edits, setEdits] = useState(initialEdits);
  const [problem, setProblem] = useState<string | null>(null);
  const [saving, setSaving] = useState<Saving>({ state: "idle" });
  // The newest changes, readable straight away, and the saves in order so an older one never lands last.
  const latest = useRef(initialEdits);
  const queue = useRef(Promise.resolve());
  const unsaved = useRef(false);

  const save = () => {
    setSaving({ state: "saving" });
    queue.current = queue.current.then(async () => {
      const sent = latest.current;
      const message = await store(token, sent);
      unsaved.current = !!message;
      if (sent !== latest.current) return; // a newer change is about to be saved
      setSaving(message ? { state: "failed", message } : { state: "saved" });
    });
  };
  const update = (next: ProspectEdits) => {
    latest.current = next;
    setEdits(next);
    setProblem(null);
    save();
  };
  const change = (part: keyof ProspectEdits, key: string, v: number | null) => {
    const bad = v == null ? null : editProblem(key, v);
    if (bad) return setProblem(bad);
    const values = { ...latest.current[part] };
    const original = part === "inputs" ? base.inputs[key] : base.settings[key as keyof typeof base.settings];
    // Cleared, or typed back to the starting number: no longer a change.
    if (v == null || v === original) delete values[key];
    else values[key] = v;
    update({ ...latest.current, [part]: values });
  };

  const editor: Editor = {
    client: true,
    canEdit,
    setInput: (field, v) => change("inputs", field, v == null ? null : Math.round(v)),
    setSetting: (key, v) => change("settings", key, v),
    overridden: new Set([...Object.keys(edits.inputs), ...Object.keys(edits.settings)]),
  };
  const { r, settings } = useMemo(() => prospectResult(base, edits), [base, edits]);
  const tones: StaffTone = {
    ...staffTone,
    ...Object.fromEntries(Object.keys(edits.inputs).map((k) => [k, "yours" as const])),
  };
  const count = Object.keys(edits.inputs).length + Object.keys(edits.settings).length;

  const status = (
    <div className="no-print flex min-h-9 flex-wrap items-center gap-x-4 gap-y-1 text-sm text-deck-ink/70">
      <span role="status">
        {saving.state === "saving"
          ? "Saving…"
          : saving.state === "failed"
            ? null
            : count === 0
              ? "Change any number to match your company. The CXO summary updates with it."
              : `${count} ${count === 1 ? "number" : "numbers"} changed · saved`}
      </span>
      {saving.state === "failed" && (
        <span role="alert" className="text-bad">
          {saving.message}{" "}
          <button type="button" onClick={save} className="font-semibold underline">
            Try again
          </button>
        </span>
      )}
      {count > 0 && (
        <button
          type="button"
          onClick={() => update(NO_EDITS)}
          className="font-semibold text-[#4048C8] underline-offset-2 hover:underline"
        >
          Go back to the original numbers
        </button>
      )}
    </div>
  );

  return (
    <EditContext.Provider value={editor}>
      <GuidedTour steps={TOUR} seenKey="tj-tour-prospect" finish={TOUR_FINISH} />
      <ProspectTabs
        status={status}
        calculation={
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
              <h1 className="text-2xl font-bold text-deck-ink">
                What {company.name} spends today, and what AI could save
              </h1>
              <button
                type="button"
                onClick={startTour}
                className="no-print inline-flex items-center gap-1.5 rounded-full border border-deck-line bg-white px-4 py-1.5 text-sm font-semibold text-deck-blue transition hover:border-deck-bright focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-deck-blue"
              >
                <Compass className="h-4 w-4" aria-hidden /> Take a tour
              </button>
            </div>
            <div data-tour="colours">
              <Legend />
            </div>
            {problem && (
              <p role="alert" className="text-sm font-semibold text-bad">
                {problem}
              </p>
            )}
            <HoursTable r={r} staffTone={tones} />
            <p className="no-print text-xs text-deck-ink/60">
              Changes are saved to this link, where your Techjays contact can see them.
            </p>
          </div>
        }
        summary={
          r.costSavings > 0 ? (
            <>
              <ShareBar token={token} ready={() => queue.current.then(() => !unsaved.current)} />
              <CxoDeck
                company={company.name}
                domain={company.domain}
                logoUrl={company.logoUrl}
                r={r}
                settings={settings}
                staffTone={tones}
              />
            </>
          ) : (
            <p className="rounded-[28px] bg-white p-8 text-deck-ink">
              There are no savings to show with these numbers. Enter staff for at least one area in the Calculator tab.
            </p>
          )
        }
      />
    </EditContext.Provider>
  );
}

/** Saves the changes; returns what went wrong, or null. */
async function store(token: string, edits: ProspectEdits): Promise<string | null> {
  try {
    const res = await fetch(`/api/p/${token}`, {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(edits),
      keepalive: true, // finish even if the tab closes
    });
    if (res.ok) return null;
    return res.status === 404
      ? "This link has been switched off, so your changes can't be saved."
      : "Your changes couldn't be saved.";
  } catch {
    return "Your changes couldn't be saved. Check your connection.";
  }
}
