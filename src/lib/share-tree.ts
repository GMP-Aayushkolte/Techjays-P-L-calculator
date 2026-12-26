export interface ShareRow {
  id: string;
  parent_id: string | null;
  kind: "email" | "link";
  sender: string;
  recipient: string | null;
  status: "pending" | "sent" | "failed";
  created_at: string;
  opened_at: string | null;
  last_opened_at: string | null;
}
export type ShareNode = ShareRow & { passedOn: ShareNode[] };

/** Puts each share under the one it was passed on from, oldest first. */
export function shareTree(rows: ShareRow[]): ShareNode[] {
  const nodes = new Map(rows.map((r) => [r.id, { ...r, passedOn: [] as ShareNode[] }]));
  const top: ShareNode[] = [];
  for (const node of [...nodes.values()].sort((a, b) => a.created_at.localeCompare(b.created_at)))
    ((node.parent_id && nodes.get(node.parent_id)?.passedOn) || top).push(node);
  return top;
}
