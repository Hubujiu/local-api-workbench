import assert from "node:assert/strict";
import test from "node:test";
import { recycleBinEntries } from "../public/empty-trash.js";

test("the workspace recycle bin combines legacy rows and active batches without double-counting their members", () => {
  const active = { requests: [{ id: "r" }] };
  assert.deepEqual(recycleBinEntries(active, [{ id: "p" }]), []);
  const current = {
    requests: [
      { id: "batched", name: "Orders", deletedAt: "2026-11-30T01:00:00Z" },
      { id: "legacy", name: "Users", deletedAt: "2026-11-29T02:00:00Z" },
    ],
    apiResourceTrash: {
      batches: [
        {
          id: "batch",
          selectedTargetIds: ["folder:API"],
          requestIds: ["batched"],
          documents: [{ id: "md", title: "Guide" }],
          deletedAt: "2026-11-30T01:00:00Z",
        },
        { id: "old", restoredAt: "2026-11-29T01:00:00Z" },
      ],
    },
  };
  assert.deepEqual(
    recycleBinEntries(current, [
      { id: "archive", name: "Legacy", archived: true },
    ]).map(({ kind, id, name }) => [kind, id, name]),
    [
      ["batch", "batch", "API"],
      ["request", "legacy", "Users"],
      ["project", "archive", "Legacy"],
    ],
  );
});
