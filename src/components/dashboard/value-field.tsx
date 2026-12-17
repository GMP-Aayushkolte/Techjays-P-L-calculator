"use client";
import { useEffect, useRef, useState } from "react";
import { MessageSquareText, RotateCcw } from "lucide-react";
import { SourceBadge, type BadgeKind } from "@/components/source-badge";
import { Tip } from "@/components/ui/tooltip";
import { cn, fmt } from "@/lib/utils";
import { SOURCE_LABEL, type DbSource, type FieldUnit } from "@/lib/fields";
import type { Fact, SessionInput } from "@/lib/session-data";
import type { SessionApi } from "./use-session";

export function formatValue(v: number | null | undefined, unit: FieldUnit) {
  if (v == null) return "";
  if (unit === "usd") return fmt.usd(v);
  if (unit === "pct") return fmt.pct(v, v % 1 === 0 ? 0 : 2);
  return fmt.int(v);
}

const parse = (s: string): number | null => {
  const t = s.replace(/[$,%\s]/g, "");
  if (!t) return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : NaN;
};

/** What badge a field shows: Empty when blank, else where the value came from. */
function badgeFor(input: SessionInput | undefined, draft: number | null | undefined): BadgeKind {
  if (draft !== undefined) return draft === null ? "default" : "manual";
  if (!input || input.value_num == null) return "default";
  return input.origin;
}

/** Other sources' values for a field, for the conflict hover. */
export function conflictsFor(field: string, facts: Fact[], chosen: number | null | undefined, chosenSource?: DbSource) {
  return facts.filter(
    (f) =>
      f.field_key === field &&
      f.value_num != null &&
      (f.source !== chosenSource || f.value_num !== chosen) &&
      f.value_num !== chosen,
  );
}

/**
 * Number input that carries its source.
 *  - typing recalculates at once (draft); leaving the field saves via edit_input
 *  - Manual values show "edited" and the source value on hover, plus Reset to source
 *  - empty fields get a dashed outline and "Enter value"
 */
export function ValueField({
  api,
  field,
  unit,
  label,
  withNote = false,
  compact = false,
  dense = false,
  placeholder,
}: {
  api: SessionApi;
  field: string;
  unit: FieldUnit;
  label?: string;
  withNote?: boolean;
  compact?: boolean;
  /** Small input coloured by source, no badge: for tight tables. */
  dense?: boolean;
  placeholder?: string;
}) {
  const input = api.data.inputs.find((i) => i.field_key === field);
  const draft = api.drafts[field];
  const value = draft !== undefined ? draft : (input?.value_num ?? null);
  const [text, setText] = useState(formatValue(value, unit));
  const [focused, setFocused] = useState(false);
  const [note, setNote] = useState(input?.note ?? "");
  const [noteOpen, setNoteOpen] = useState(!!input?.note && withNote);
  const [invalid, setInvalid] = useState(false);
  const box = useRef<HTMLInputElement>(null);
  // A soft shake the moment a value turns invalid (restarted each time, never while it stays invalid).
  const flagInvalid = (bad: boolean) => {
    if (bad && !invalid && box.current) {
      box.current.classList.remove("animate-shake");
      void box.current.offsetWidth;
      box.current.classList.add("animate-shake");
    }
    setInvalid(bad);
  };

  useEffect(() => {
    if (!focused) setText(formatValue(value, unit));
  }, [value, unit, focused]);
  useEffect(() => setNote(input?.note ?? ""), [input?.note]);

  const kind = badgeFor(input, draft);
  const empty = value == null;
  const best = api.data.best.find((b) => b.field_key === field);
  const conflicts = conflictsFor(
    field,
    api.data.facts,
    value,
    kind === "manual" ? undefined : (input?.origin as DbSource),
  );
  const isManual = kind === "manual";
  const hasSource = input?.source_value != null || best?.value_num != null;

  const hover = (
    <div className="space-y-1">
      {isManual && hasSource && (
        <p>
          Edited by AE. Source value:{" "}
          <strong className="tnum">{formatValue(input?.source_value ?? best?.value_num, unit)}</strong>
          {best && ` (${SOURCE_LABEL[best.source]})`}
        </p>
      )}
      {isManual && !hasSource && <p>Entered by the AE. No source had a value.</p>}
      {!isManual && input?.source_fetched_at && (
        <p suppressHydrationWarning>Fetched {new Date(input.source_fetched_at).toLocaleDateString()}</p>
      )}
      {conflicts.length > 0 && (
        <p>
          Other sources:{" "}
          {conflicts.map((c, i) => (
            <span key={c.source} className="tnum">
              {i > 0 && " · "}
              {SOURCE_LABEL[c.source]}: {formatValue(c.value_num, unit)}
            </span>
          ))}
        </p>
      )}
      {input?.note && <p>Note: {input.note}</p>}
    </div>
  );
  const hasHover = isManual || conflicts.length > 0 || !!input?.note || !!input?.source_fetched_at;

  return (
    <div className={cn(compact ? "" : "space-y-1.5")}>
      <div className="flex items-center gap-2">
        {label && <span className="flex-1 text-sm text-ink">{label}</span>}
        {!dense && (
          <Tip content={hasHover ? hover : null}>
            <span className="inline-flex min-w-[78px] items-center justify-end gap-1.5">
              <SourceBadge kind={kind} />
              {conflicts.length > 0 && !isManual && (
                <span className="text-[11px] text-ink-muted tnum">
                  {SOURCE_LABEL[conflicts[0].source]}: {formatValue(conflicts[0].value_num, unit)}
                </span>
              )}
            </span>
          </Tip>
        )}
        <input
          ref={box}
          inputMode="decimal"
          aria-label={label ?? field}
          aria-invalid={invalid || undefined}
          aria-describedby={invalid ? `${field}-error` : undefined}
          onAnimationEnd={(e) => e.currentTarget.classList.remove("animate-shake")}
          value={text}
          placeholder={empty ? (dense ? "–" : (placeholder ?? "Enter value")) : undefined}
          onFocus={(e) => {
            setFocused(true);
            setText(value == null ? "" : String(value));
            e.currentTarget.select();
          }}
          onChange={(e) => {
            setText(e.target.value);
            const n = parse(e.target.value);
            flagInvalid(Number.isNaN(n) || (n !== null && n < 0));
            if (!Number.isNaN(n as number) && (n === null || n >= 0)) api.setDraft(field, n);
          }}
          onBlur={async () => {
            setFocused(false);
            const n = parse(text);
            if (Number.isNaN(n as number) || (n !== null && n < 0)) {
              setInvalid(false);
              setText(formatValue(input?.value_num ?? null, unit));
              return;
            }
            if (draft !== undefined) await api.commit(field, n);
          }}
          onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
          title={
            dense
              ? empty
                ? "Empty: enter a value"
                : isManual
                  ? "Entered by the AE"
                  : `From ${SOURCE_LABEL[input?.origin as DbSource] ?? "a source"}`
              : undefined
          }
          className={cn(
            "num rounded-btn border bg-card text-ink outline-none transition-[border-color,box-shadow,transform,background-color] duration-200 ease-brand hover:border-accent/60 focus:-translate-y-px focus:border-accent focus:shadow-[0_0_0_4px_rgb(var(--accent)/0.16),0_6px_16px_rgb(36_64_216/0.12)] motion-reduce:focus:translate-y-0",
            dense ? "h-7 w-20 px-2 text-sm font-semibold" : "h-9 w-28 px-2.5 text-sm",
            empty ? "border-dashed border-ink-muted/50 placeholder:text-ink-muted/70" : "border-line",
            dense &&
              !empty &&
              (isManual ? "border-dashed border-accent text-accent-ink" : "border-accent/70 bg-tile text-accent-ink"),
            invalid && "border-bad bg-bad/5 focus:border-bad focus:shadow-[0_0_0_4px_rgb(var(--bad)/0.15)]",
          )}
        />
        <div className={cn("flex shrink-0 items-center justify-end gap-0.5", dense ? "w-6" : "w-14")}>
          {withNote && (
            <Tip content={input?.note ? "Edit note" : "Add a note from the call"}>
              <button
                type="button"
                onClick={() => setNoteOpen((o) => !o)}
                className={cn("rounded p-1 hover:bg-bg", input?.note ? "text-accent-ink" : "text-ink-muted")}
                aria-label="Note"
              >
                <MessageSquareText className="h-4 w-4" />
              </button>
            </Tip>
          )}
          {isManual && hasSource && (
            <Tip content="Reset to source">
              <button
                type="button"
                onClick={() => api.reset(field)}
                className="rounded p-1 text-ink-muted hover:bg-bg hover:text-ink"
                aria-label="Reset to source"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
            </Tip>
          )}
        </div>
      </div>
      {invalid && (
        <p id={`${field}-error`} role="alert" className="animate-rise text-right text-[11px] font-medium text-bad">
          Enter a number of 0 or more
        </p>
      )}
      {withNote && noteOpen && (
        <input
          value={note}
          onChange={(e) => setNote(e.target.value)}
          onBlur={() => {
            if ((note || null) !== (input?.note ?? null)) api.commit(field, value, note || null);
          }}
          onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
          placeholder="Where this number came from"
          className="h-8 w-full rounded-btn border border-line bg-bg px-2.5 text-xs text-ink outline-none focus:border-accent"
        />
      )}
    </div>
  );
}
