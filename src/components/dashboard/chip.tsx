"use client";
import { createContext, useContext, useState, type ReactNode } from "react";
import { SETTING_KIND, deptRateKey, type SettingKey } from "@/lib/calculator";
import type { DeptKey } from "@/lib/fields";
import type { Tone } from "@/lib/tones";
import { cn } from "@/lib/utils";

export const TONE: Record<Tone, string> = {
  prospect: "border-accent bg-tile text-accent-ink",
  ae: "border-dashed border-accent bg-card text-accent-ink",
  public:
    "border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-100",
  techjays:
    "border-violet-200 bg-violet-50 text-violet-900 dark:border-violet-800 dark:bg-violet-950/40 dark:text-violet-100",
  assumption: "border-dashed border-orange-400 bg-orange-50 text-orange-900 dark:bg-orange-950/40 dark:text-orange-100",
  result: "border-tj-navy bg-tj-navy text-white dark:border-white dark:bg-white dark:text-black",
  final: "border-accent bg-accent text-on-accent",
  missing: "border-dashed border-ink-muted/50 bg-card text-ink-muted",
  yours: "border-[#4048C8] bg-[#4048C8] text-white",
};

/** How a chip can be changed: the number it holds and where a new one goes. */
interface ChipEdit {
  value: number | null;
  kind: "pct" | "num" | "usd";
  onSave: (v: number | null) => void;
}

type RateKey = `rate:${string}`;

/** Lets the dashboard and a prospect's link make chips editable; the share page leaves it empty (read-only). */
export interface Editor {
  /** A setting, or a per-team override such as `rate:<dept>` (a team's cost per hour). */
  setSetting: (key: SettingKey | RateKey, v: number | null) => void;
  setInput: (field: string, v: number | null) => void;
  overridden: Set<string>;
  /** Set on a prospect's own link: client wording, and only the numbers canEdit allows can change. */
  client?: boolean;
  canEdit?: (key: string) => boolean;
}
export const EditContext = createContext<Editor | null>(null);

const toText = (e: ChipEdit) =>
  e.value == null
    ? ""
    : e.kind === "pct"
      ? String(Math.round(e.value * 100 * 100) / 100)
      : String(Math.round(e.value * 100) / 100);

/** One number with the colour of its source. With `edit` it can be clicked and changed. */
export function Chip({
  v,
  label,
  tone,
  edit,
  className,
  compact,
}: {
  v: ReactNode;
  label: string;
  tone: Tone;
  edit?: ChipEdit;
  className?: string;
  /** No caption under the number: the table column already names it. */
  compact?: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState("");
  const box = cn(
    "inline-flex min-w-[56px] flex-col items-center justify-center rounded-md border px-2.5 text-center",
    compact ? "h-8" : "py-1",
    TONE[tone],
    className,
  );
  const caption = compact ? null : <span className="text-[9.5px] leading-tight opacity-80">{label}</span>;

  if (!edit) {
    return (
      <span className={box}>
        <span className="font-heading text-sm font-bold leading-tight tnum">{v}</span>
        {caption}
      </span>
    );
  }
  if (editing) {
    const done = (save: boolean) => {
      setEditing(false);
      if (!save) return;
      const t = text.replace(/[$,%\s]/g, "");
      if (t === "") return edit.onSave(null);
      const n = Number(t);
      if (!Number.isFinite(n) || n < 0) return;
      edit.onSave(edit.kind === "pct" ? n / 100 : n);
    };
    return (
      <span className={cn(box, "ring-2 ring-accent")}>
        <span className="flex max-w-full items-center gap-0.5 font-heading text-sm font-bold leading-tight">
          {edit.kind === "usd" && "$"}
          <input
            autoFocus
            inputMode="decimal"
            value={text}
            aria-label={label}
            onChange={(e) => setText(e.target.value)}
            onFocus={(e) => e.currentTarget.select()}
            onBlur={() => done(true)}
            onKeyDown={(e) => {
              if (e.key === "Enter") done(true);
              if (e.key === "Escape") done(false);
            }}
            className="w-16 min-w-0 bg-transparent text-center outline-none tnum"
          />
          {edit.kind === "pct" && "%"}
        </span>
        {caption}
      </span>
    );
  }
  return (
    <button
      type="button"
      title="Click to change. Clear it to go back to the default."
      aria-label={`${label}: click to change`}
      onClick={() => {
        setText(toText(edit));
        setEditing(true);
      }}
      className={cn(box, "cursor-text transition-shadow hover:ring-2 hover:ring-accent/60")}
    >
      <span className="font-heading text-sm font-bold leading-tight tnum">{v}</span>
      {caption}
    </button>
  );
}

/** What can be edited on this page, and how each number is coloured. Nothing is editable on read-only pages. */
export function useEdits() {
  const ed = useContext(EditContext);
  const may = (key: string) => !!ed && (ed.canEdit?.(key) ?? true);
  return {
    ed,
    setting: (key: SettingKey, value: number, kind: ChipEdit["kind"]): ChipEdit | undefined =>
      ed && may(key) ? { value, kind, onSave: (v) => ed.setSetting(key, v) } : undefined,
    input: (field: string, value: number | null): ChipEdit | undefined =>
      ed && may(field) ? { value, kind: "num", onSave: (v) => ed.setInput(field, v) } : undefined,
    /** A team's cost per hour. */
    rate: (dept: DeptKey, value: number): ChipEdit | undefined => {
      const key = deptRateKey(dept);
      return ed && may(key) ? { value, kind: "usd", onSave: (v) => ed.setSetting(key, v) } : undefined;
    },
    /** A setting keeps the colour of its source until someone changes it for this calculator. */
    tone: (key: SettingKey): Tone => (ed?.overridden.has(key) ? (ed.client ? "yours" : "ae") : SETTING_KIND[key]),
    /** A number from the call: the prospect's own once they change it. */
    typed: (field: string): Tone => (ed?.client && ed.overridden.has(field) ? "yours" : "ae"),
  };
}
