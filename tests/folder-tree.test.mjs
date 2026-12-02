import test from "node:test";
import assert from "node:assert/strict";
import {
  allocateFolderPath,
  folderTree,
  moveFolderTree,
  reservedFolderPaths,
  setFolderDisplayName,
} from "../public/folder-tree.js";
test("nested folders retain exact paths, implicit parents, and prefix isolation", () => {
  const roots = folderTree([
    "Orders/Recent/Today",
    "Orders/Archive",
    "Orders2",
    "Empty",
  ]);
  assert.deepEqual(
    roots.map((x) => x.path),
    ["Orders", "Orders2", "Empty"],
  );
  assert.equal(roots[0].children[0].children[0].path, "Orders/Recent/Today");
  assert.equal(roots[0].children[0].name, "Recent");
});
test("subtree rename moves all resource kinds and settings without changing snapshots", () => {
  const project = {
    folders: ["Orders", "Orders/Child", "Orders2"],
    requests: [{ folder: "Orders/Child" }],
    documents: [{ folder: "Orders" }],
    protocols: [{ folder: "Orders/Child" }],
    settings: {
      grpcDefinitions: [{ folder: "Orders/Missing" }],
      socketioDefinitions: [{ folder: "Orders" }, { folder: "Orders2" }],
      folderParameters: { "Orders/Child": { query: [] } },
      folderAuth: { Orders: { type: "none" } },
      folderScripts: { "Orders/Child": { beforeScript: "x" } },
      folderServices: { Orders: "s" },
    },
    plans: [{ steps: [{ request: { folder: "Orders/Child" } }] }],
  };
  const result = moveFolderTree(project, "Orders", "Sales");
  assert.deepEqual(result.folders, ["Sales", "Sales/Child", "Orders2"]);
  assert.equal(result.requests[0].folder, "Sales/Child");
  assert.equal(result.documents[0].folder, "Sales");
  assert.equal(result.protocols[0].folder, "Sales/Child");
  assert.equal(result.settings.grpcDefinitions[0].folder, "Sales/Missing");
  assert.deepEqual(
    result.settings.socketioDefinitions.map(({ folder }) => folder),
    ["Sales", "Orders2"],
  );
  assert(result.settings.folderParameters["Sales/Child"]);
  assert.equal(result.settings.folderServices.Sales, "s");
  assert.equal(result.plans[0].steps[0].request.folder, "Orders/Child");
  assert.equal(project.requests[0].folder, "Orders/Child");
  const removed = moveFolderTree(project, "Orders", null);
  assert.equal(removed.requests[0].folder, "");
  assert.deepEqual(removed.folders, ["Orders2"]);
  assert.deepEqual(removed.settings.folderScripts, {});
});
test("subtree conflicts and invalid moves fail atomically including implicit destinations", () => {
  const p = { folders: ["A/B", "X/B"], requests: [], settings: {} };
  const before = JSON.stringify(p);
  assert.throws(() => moveFolderTree(p, "Missing", "New"), /不存在/);
  for (const next of ["X", "A/B", "../Z", "A//Z", "/Z", "Z/"])
    assert.throws(() => moveFolderTree(p, "A", next));
  assert.equal(JSON.stringify(p), before);
  assert.throws(() =>
    moveFolderTree(
      {
        folders: ["A"],
        settings: { folderAuth: { "Z/Child": { type: "none" } } },
      },
      "A",
      "Z",
    ),
  );
});

test("legacy opaque folder names can be renamed safely without allowing new unsafe paths", () => {
  const p = {
    folders: ["constructor"],
    requests: [{ folder: "constructor" }],
    settings: {},
  };
  const moved = moveFolderTree(p, "constructor", "Renamed");
  assert.equal(moved.requests[0].folder, "Renamed");
  assert.equal(p.requests[0].folder, "constructor");
  assert.throws(() => moveFolderTree(moved, "Renamed", "__proto__"));
});

test("folder allocation keeps same-name siblings independent through recycling", () => {
  const project = {
    folders: ["Parent/Orders"],
    apiResourceTrash: {
      batches: [{ folderPaths: ["Parent/Orders (2)"] }],
    },
    settings: {},
  };
  const path = allocateFolderPath(
    reservedFolderPaths(project),
    "Parent",
    "Orders",
  );
  assert.equal(path, "Parent/Orders (3)");
  project.folders.push(path, "Parent/Orders (4)");
  setFolderDisplayName(project.settings, path, "Orders");
  const [parent] = folderTree(project.folders, project.settings);
  assert.deepEqual(
    parent.children.map(({ path, name }) => [path, name]),
    [
      ["Parent/Orders", "Orders"],
      ["Parent/Orders (3)", "Orders"],
      ["Parent/Orders (4)", "Orders (4)"],
    ],
  );
});
