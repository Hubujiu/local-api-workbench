import { folderDisplayPath } from "./folder-tree.js";

export function recycleBinEntries(project, projects) {
  const history = project.apiResourceTrash?.batches || [];
  const batches = history.filter((batch) => !batch.restoredAt);
  const graph = project.settings?.nativeInheritance;
  const nativeFolders = new Set(
    graph?.folderLifecycle?.records
      ?.filter((record) => record.state === "recycled")
      .map((record) => record.batchId),
  );
  const supportedBatches = batches.filter(
    (batch) => !graph || nativeFolders.has(batch.id),
  );
  const requestById = new Map(project.requests.map((item) => [item.id, item]));
  const latestBatch = new Map(
    history.flatMap((batch) =>
      (batch.requestIds || []).map((id) => [id, batch]),
    ),
  );
  const batchedRequests = new Set(
    supportedBatches.flatMap((batch) =>
      batch.requestIds.filter(
        (id) =>
          latestBatch.get(id) === batch &&
          requestById.get(id)?.deletedAt === batch.deletedAt,
      ),
    ),
  );

  return [
    ...supportedBatches.map((batch) => {
      const names = new Map([
        ...batch.documents.map((item) => [item.id, item.title]),
        ...(batch.protocolDefinitions || []).map(({ definition }) => [
          definition.id,
          definition.name,
        ]),
      ]);
      const folderSettings = {
        folderDisplayNames: {
          ...project.settings?.folderDisplayNames,
          ...batch.folderSettings?.folderDisplayNames,
        },
      };
      const labels = batch.selectedTargetIds.map((id) =>
        id.startsWith("folder:")
          ? folderDisplayPath(id.slice(7), folderSettings)
          : names.get(id) || requestById.get(id)?.name || id,
      );
      const count =
        batch.requestIds.length +
        batch.documents.length +
        (batch.protocolDefinitions?.length || 0);
      const children = (batch.protocolDefinitions || [])
        .filter(
          ({ tcpWorkspaces }) =>
            tcpWorkspaces?.parentId &&
            batch.selectedTargetIds.includes(tcpWorkspaces.parentId),
        )
        .map(({ definition }) => definition.name);
      return {
        ...(children.length ? { children } : {}),
        kind: "batch",
        id: batch.id,
        name: labels.join("、"),
        detail: count
          ? count + " 项 · " + dateLabel(batch.deletedAt)
          : dateLabel(batch.deletedAt),
      };
    }),
    ...project.requests
      .filter((item) => item.deletedAt && !batchedRequests.has(item.id))
      .map((item) => ({
        kind: "request",
        id: item.id,
        name: item.name,
        detail: dateLabel(item.deletedAt),
        method: item.method,
      })),
    ...projects
      .filter((item) => item.archived)
      .map((item) => ({
        kind: "project",
        id: item.id,
        name: item.name,
        detail: "归档项目 · 仅可恢复",
      })),
  ];
}

function dateLabel(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? ""
    : date.toLocaleString("zh-CN", { hour12: false });
}
