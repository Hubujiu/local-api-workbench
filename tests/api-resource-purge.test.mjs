import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { recycleBinEntries } from "../public/empty-trash.js";
import { Store } from "../src/runtime.mjs";
import { normalizeRequest, importIntoProject } from "../src/core.mjs";
import { nativeInheritanceFixture } from "./fixtures/native-inheritance.mjs";

async function fixture(t) {
  const dir = await mkdtemp(join(tmpdir(), "purge-project-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  return new Store(dir);
}
const target = (kind, id) => ({ kind, id });
const input = (p, targets) => ({
  configRevision: p.configRevision,
  fingerprint: p._diskFingerprint,
  targets,
});

test("purge checks the whole selection and its revision, removes only current tombstones and persists across reload", async (t) => {
  const store = await fixture(t);
  const p = await store.create("Purge");
  const foreign = await store.create("Other");
  p.folders = ["Removed"];
  p.requests = [
    normalizeRequest({ id: "live", name: "Current" }),
    normalizeRequest({ id: "batched", name: "Member", folder: "Removed" }),
    {
      ...normalizeRequest({ id: "loose", name: "Standalone" }),
      deletedAt: "2026-12-01T00:00:00.000Z",
    },
  ];
  await store.save(p);
  let saved = await store.get(p.id);
  saved = await store.trashAPIResources(p.id, {
    configRevision: saved.configRevision,
    targetIds: ["folder:Removed"],
  });
  const id = saved.apiResourceTrash.batches.at(-1).id;
  const purge = (targets) =>
    store.purgeAPIResources(p.id, input(saved, targets));
  for (const invalid of [
    [target("request", "loose"), target("request", "live")],
    [target("request", "batched")],
    [target("project", foreign.id)],
    [target("batch", id), target("batch", id)],
    [target("request", "missing")],
  ])
    await assert.rejects(purge(invalid));
  assert.equal((await store.get(p.id)).configRevision, saved.configRevision);
  const old = input(saved, [target("batch", id)]);
  await purge([target("request", "loose"), target("batch", id)]);
  await assert.rejects(store.purgeAPIResources(p.id, old));
  const reread = await store.get(p.id);
  assert.deepEqual(
    reread.requests.map((r) => r.id),
    ["live"],
  );
  assert.equal(reread.apiResourceTrash.batches.length, 0);
  assert.equal(reread.configRevision, saved.configRevision + 1);
  assert.deepEqual(await store.get(foreign.id), foreign);
});

test("purge of a recycled native subtree also removes its bindings and earlier completed lifecycle reference", async (t) => {
  const store = await fixture(t);
  const p = await store.create("Native purge");
  importIntoProject(p, nativeInheritanceFixture(), {
    inheritanceMode: "preserve",
  });
  await store.save(p);
  let current = await store.get(p.id);
  const edit = async (operation) => {
    current = await store.editNativeInheritance(p.id, {
      configRevision: current.configRevision,
      operation,
    });
  };
  await edit({ type: "recycle-folder", sourceId: "folder" });
  await edit({
    type: "restore-folder",
    batchId: current.apiResourceTrash.batches.at(-1).id,
  });
  await edit({ type: "recycle-folder", sourceId: "folder" });
  await store.purgeAPIResources(
    p.id,
    input(current, [
      target("batch", current.apiResourceTrash.batches.at(-1).id),
    ]),
  );
  const reread = await store.get(p.id);
  assert.deepEqual(reread.settings.nativeInheritance.bindings, []);
  assert.deepEqual(reread.settings.nativeInheritance.folders, []);
  assert.equal(reread.settings.nativeInheritance.folderLifecycle, undefined);
  assert.deepEqual(reread.requests, []);
  assert.deepEqual(reread.apiResourceTrash.batches, []);
});

test("a later standalone deletion has its own selection and survives removal of the old folder batch", async (t) => {
  const store = await fixture(t);
  const p = await store.create("Repeated deletion");
  p.folders = ["Old"];
  p.requests = [
    normalizeRequest({ id: "member", name: "Member", folder: "Old" }),
  ];
  await store.save(p);
  let before = await store.get(p.id);
  before = await store.trashAPIResources(p.id, {
    configRevision: before.configRevision,
    targetIds: ["folder:Old"],
  });
  const batchId = before.apiResourceTrash.batches[0].id;
  delete before.requests[0].deletedAt;
  await store.save(before);
  before = await store.get(p.id);
  before.requests[0].deletedAt = new Date(
    Date.parse(before.apiResourceTrash.batches[0].deletedAt) + 1000,
  ).toISOString();
  await store.save(before);
  before = await store.get(p.id);
  assert.deepEqual(
    recycleBinEntries(before, []).map(({ kind, id }) => ({ kind, id })),
    [target("batch", batchId), target("request", "member")],
  );
  await store.purgeAPIResources(
    p.id,
    input(before, [target("batch", batchId)]),
  );
  const after = await store.get(p.id);
  assert.deepEqual(after.requests, before.requests);
  assert.deepEqual(
    recycleBinEntries(after, []).map(({ kind, id }) => ({ kind, id })),
    [target("request", "member")],
  );
});

test("concurrent purge submissions only commit once", async (t) => {
  const store = await fixture(t),
    p = await store.create("Competing removal");
  p.requests = [
    {
      ...normalizeRequest({ id: "item", name: "Member" }),
      deletedAt: "2026-12-01T00:00:00.000Z",
    },
  ];
  await store.save(p);
  const before = await store.get(p.id);
  const batch = input(before, [target("request", "item")]);
  const results = await Promise.allSettled([
    store.purgeAPIResources(p.id, batch),
    store.purgeAPIResources(p.id, batch),
  ]);
  assert.deepEqual(results.map((r) => r.status).sort(), [
    "fulfilled",
    "rejected",
  ]);
  assert.equal(
    (await store.get(p.id)).configRevision,
    before.configRevision + 1,
  );
});
