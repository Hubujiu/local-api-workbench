import { validateNativeInheritanceProject } from "./native-inheritance.mjs";
import {
  validateAPIResourceTrash,
  validateResourceJSON,
} from "./api-resource-lifecycle.mjs";

// Purge only the tombstones confirmed for this project and this revision.
// A restored HTTP member or a later deletion of that ID belongs to another action.
export function purgeAPIResources(project, targets) {
  validateResourceJSON(targets, 2 * 1024 * 1024);
  if (!Array.isArray(targets) || !targets.length || targets.length > 11000)
    throw Error("请选择当前项目回收站内的资源");
  if (project.archived) throw Error("归档项目不能清理资源");
  validateAPIResourceTrash(project);
  const native = validateNativeInheritanceProject(project);
  const batches = project.apiResourceTrash?.batches || [];
  const pending = new Map(
    batches
      .filter(
        (b) =>
          !b.restoredAt &&
          (!native ||
            native.recycled.some(({ entry }) => entry.batchId === b.id)),
      )
      .map((b) => [b.id, b]),
  );
  const deleted = new Map(
    project.requests.filter((r) => r.deletedAt).map((r) => [r.id, r]),
  );
  const latestBatch = new Map(
    batches.flatMap((batch) => batch.requestIds.map((id) => [id, batch])),
  );
  const owners = new Map(
    [...deleted].flatMap(([id, request]) => {
      const batch = latestBatch.get(id);
      return batch &&
        pending.has(batch.id) &&
        batch.deletedAt === request.deletedAt
        ? [[id, batch]]
        : [];
    }),
  );
  const requests = new Set(),
    batchIds = new Set(),
    folders = new Set();
  const seen = new Set();
  for (const item of targets) {
    if (
      !item ||
      typeof item !== "object" ||
      Object.keys(item).length !== 2 ||
      !["request", "batch"].includes(item.kind) ||
      typeof item.id !== "string" ||
      seen.has(item.kind + ":" + item.id)
    )
      throw Error("回收站目标无效或重复");
    seen.add(item.kind + ":" + item.id);
    if (item.kind === "request") {
      if (!deleted.has(item.id) || owners.has(item.id))
        throw Error("此接口已不在可删除范围，请刷新后核对");
      requests.add(item.id);
    } else {
      const batch = pending.get(item.id);
      if (!batch) throw Error("此批次已不在回收站，请刷新后核对");
      batchIds.add(batch.id);
      for (const id of batch.requestIds)
        if (owners.get(id) === batch) requests.add(id);
      for (const folder of native?.recycled.find(
        ({ entry }) => entry.batchId === batch.id,
      )?.folders || [])
        folders.add(folder.sourceId);
    }
  }
  const next = structuredClone(project);
  next.requests = next.requests.filter((item) => !requests.has(item.id));
  if (native) {
    const graph = next.settings.nativeInheritance;
    graph.bindings = graph.bindings.filter(
      (binding) => !requests.has(binding.requestId),
    );
    graph.folders = graph.folders.filter(
      (folder) => !folders.has(folder.sourceId),
    );
    if (graph.folderLifecycle) {
      // Earlier completed restores referencing a removed graph ID can no longer
      // describe a restorable subtree. Other active or completed records remain.
      for (const { state, sourceId, batchId } of graph.folderLifecycle
        .records) {
        if (
          state === "restored" &&
          (folders.has(sourceId) ||
            batches
              .find((b) => b.id === batchId)
              ?.requestIds.some((id) => requests.has(id)))
        )
          batchIds.add(batchId);
      }
      graph.folderLifecycle.records = graph.folderLifecycle.records.filter(
        (r) => !batchIds.has(r.batchId),
      );
      if (!graph.folderLifecycle.records.length) delete graph.folderLifecycle;
    }
  }
  if (next.apiResourceTrash)
    next.apiResourceTrash.batches = next.apiResourceTrash.batches.filter(
      (b) => !batchIds.has(b.id),
    );
  validateAPIResourceTrash(next);
  validateNativeInheritanceProject(next);
  return next;
}
