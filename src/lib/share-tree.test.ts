import { describe, expect, it } from "vitest";
import { shareTree, type ShareRow } from "./share-tree";

const row = (id: string, parent_id: string | null, day: number) =>
  ({ id, parent_id, created_at: `2026-01-0${day}T00:00:00Z` }) as ShareRow;

describe("shareTree", () => {
  it("nests what was passed on, oldest first, whatever the order of the rows", () => {
    const tree = shareTree([row("board", "cfo", 3), row("ops", null, 4), row("cfo", null, 2), row("it", "cfo", 2)]);
    expect(tree.map((n) => n.id)).toEqual(["cfo", "ops"]);
    expect(tree[0].passedOn.map((n) => n.id)).toEqual(["it", "board"]);
  });
  it("still shows a share whose parent is missing", () => {
    expect(shareTree([row("a", "gone", 1)]).map((n) => n.id)).toEqual(["a"]);
  });
});
