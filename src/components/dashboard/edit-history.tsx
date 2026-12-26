import { ArrowRight } from "lucide-react";
import { FIELD_LABEL } from "@/lib/fields";
import type { EditRow } from "@/lib/session-data";
import { SourceBadge } from "./source-badge";

const show = (v: number | null) => (v == null ? "empty" : v.toLocaleString("en-US", { maximumFractionDigits: 2 }));

export function EditHistory({ edits }: { edits: EditRow[] }) {
  if (edits.length === 0) return <p className="text-sm text-ink-muted">No edits yet.</p>;
  return (
    <ol className="space-y-4">
      {edits.map((e) => (
        <li key={e.id} className="border-b border-line pb-4 last:border-0">
          <p className="font-medium text-ink">{FIELD_LABEL[e.field_key] ?? e.field_key}</p>
          <p className="mt-1 flex flex-wrap items-center gap-2 text-sm tnum">
            <span className="text-ink-muted line-through decoration-ink-muted/50">{show(e.old_value)}</span>
            {e.old_origin && <SourceBadge kind={e.old_origin} />}
            <ArrowRight className="h-3.5 w-3.5 text-ink-muted" />
            <span className="font-semibold text-ink">{show(e.new_value)}</span>
          </p>
          {e.note && <p className="mt-1 text-sm text-ink">“{e.note}”</p>}
          <p className="mt-1 text-xs text-ink-muted">
            {e.editor?.full_name || e.editor?.email || "Unknown"} · {new Date(e.edited_at).toLocaleString()}
          </p>
        </li>
      ))}
    </ol>
  );
}
