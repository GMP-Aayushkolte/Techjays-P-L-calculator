"use client";
import { useState } from "react";
import { SourceBadge } from "@/components/source-badge";
import { SETTING_LABEL, formatSetting } from "@/components/dashboard/outcomes-panels";
import type { SettingRow } from "@/lib/session-data";
import { timeAgo } from "@/lib/utils";

export function SettingsTable({ initial }: { initial: SettingRow[] }) {
  const [rows, setRows] = useState(initial);
  const [msg, setMsg] = useState<{ key: string; text: string; bad?: boolean } | null>(null);

  async function save(key: string, raw: string) {
    const value = Number(raw.replace(/[$,%\s]/g, ""));
    const row = rows.find((r) => r.key === key)!;
    if (!Number.isFinite(value) || value === row.value) return;
    const res = await fetch("/api/settings", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ key, value }) });
    const json = await res.json();
    if (!res.ok) return setMsg({ key, text: json.error ?? "Not saved", bad: true });
    setRows((rs) => rs.map((r) => (r.key === key ? { ...json, value: Number(json.value) } : r)));
    setMsg({ key, text: "Saved" });
  }

  return (
    <div className="card overflow-x-auto p-0 md:p-0">
      <table className="w-full min-w-[640px] text-sm">
        <thead className="sticky top-0 bg-card">
          <tr className="border-b border-line text-left text-xs text-ink-muted">
            <th className="px-5 py-3 font-medium">Setting</th>
            <th className="px-3 py-3 text-right font-medium">Value</th>
            <th className="px-5 py-3 font-medium">Source</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.key} className="border-b border-line last:border-0">
              <td className="px-5 py-3">
                <p className="font-medium text-ink">{SETTING_LABEL[r.key] ?? r.key}</p>
                <p className="text-xs text-ink-muted">
                  <code>{r.key}</code> · shown as {formatSetting(r.key, r.value, r.unit)} · updated {timeAgo(r.updated_at)}
                </p>
              </td>
              <td className="px-3 py-3 text-right">
                <input
                  defaultValue={String(r.value)}
                  inputMode="decimal"
                  aria-label={`Value for ${r.key}`}
                  onBlur={(e) => save(r.key, e.currentTarget.value)}
                  onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
                  className="num h-9 w-32 rounded-btn border border-line bg-card px-2.5 text-ink outline-none focus:border-tj-blue focus:ring-2 focus:ring-tj-blue/30"
                />
                {r.unit && <span className="ml-2 text-xs text-ink-muted">{r.unit}</span>}
                {msg?.key === r.key && <p className={msg.bad ? "mt-1 text-xs text-bad" : "mt-1 text-xs text-good"}>{msg.text}</p>}
              </td>
              <td className="px-5 py-3">
                <div className="flex items-start gap-2">
                  {r.is_assumption && <SourceBadge kind="assumption" />}
                  <span className="text-ink-muted">{r.source_note}</span>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
