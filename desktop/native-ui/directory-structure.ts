import {
  activeFolderPaths,
  directoryOptions,
} from "../../public/folder-tree.js";
import { directoryResourceList } from "../../public/protocol-organization.js";
import { workspaceTreeItems } from "../../public/workspace-tree-items.js";
import {
  batchResource,
  updateBatchResources,
  type DirectorySelection,
} from "./directory-batch";
import type { RecordData, Workspace } from "./workspace";

export const directoryStructureActions = {
  trash: { title: "删除选中接口", icon: "♲" },
  move: { title: "移动选中接口", icon: "folder-move" },
};
export type DirectoryStructureAction = keyof typeof directoryStructureActions;
export type DirectoryStructureIntent = {
  action: DirectoryStructureAction;
  owner: RecordData;
  items: DirectorySelection[];
};

function inheritanceFolder(owner: RecordData, path: string) {
  return owner.settings?.nativeInheritance?.folders?.find(
    (node: RecordData) => node.path === path,
  );
}

export function directoryMoveChoices(intent: DirectoryStructureIntent) {
  const { owner, items } = intent;
  const bound = items.some((item) => item.nativeInheritance);
  return directoryOptions(owner).filter(
    ([path]) => !bound || !path || !!inheritanceFolder(owner, path),
  );
}

export function directoryStructureIssue(intent: DirectoryStructureIntent) {
  const { items, owner, action } = intent;
  const hasGraph = !!owner.settings?.nativeInheritance;
  const bound = items.filter((item) => item.nativeInheritance);
  const http = items.every((item) => item.kind === "http");
  if (action === "move") {
    if (bound.length && (!http || items.length !== 1))
      return "请一次移动一个保留原生继承的接口";
    if (!http && (hasGraph || owner.settings?.apipostProtocolSources?.length))
      return "所选项目的协议保留导入来源绑定，批量移动支持 HTTP 接口";
    return "";
  }
  if (hasGraph && (!http || bound.length !== items.length))
    return "请单独选择已绑定原生继承的 HTTP 接口";
  if (!hasGraph && items.length > 100) return "请选择至多100个独立接口";
  return "";
}

function resource(owner: RecordData, row: DirectorySelection) {
  return directoryResourceList(owner, row.kind).find(
    (item: RecordData) => item.id === row.id && !item.deletedAt,
  );
}

function tcpDependents(owner: RecordData, items: DirectorySelection[]) {
  const parents = new Set(
    items
      .filter(
        (item) =>
          item.kind === "tcp" &&
          !owner.settings?.tcpWorkspaces?.[item.id]?.parentId,
      )
      .map((item) => item.id),
  );
  return (owner.protocols || [])
    .filter(
      (item: RecordData) =>
        item.type === "tcp" &&
        parents.has(owner.settings?.tcpWorkspaces?.[item.id]?.parentId),
    )
    .map((item: RecordData) => ({
      id: item.id as string,
      rowKey: "tcp:" + item.id,
      kind: "tcp",
      folder: item.folder || "",
      name: item.name || "",
      tags: item.tags || [],
    }));
}

export function directoryStructureScope(intent: DirectoryStructureIntent) {
  return [
    ...new Map(
      [...intent.items, ...tcpDependents(intent.owner, intent.items)].map(
        (item) => [item.rowKey, item] as const,
      ),
    ).values(),
  ];
}

export async function moveDirectorySelection(
  w: Workspace,
  intent: DirectoryStructureIntent,
  affected: DirectorySelection[],
  destination: string,
  current: () => boolean,
) {
  const { owner, items } = intent;
  const binding = items[0]?.nativeInheritance;
  const parentId =
    binding && destination
      ? inheritanceFolder(owner, destination)?.sourceId
      : "0";
  if (!parentId) throw Error("目标目录不属于原生继承图");
  if (destination && !activeFolderPaths(owner).has(destination))
    throw Error("目标目录已变化，请重新选择");
  const patch = (project: RecordData) => {
    const changes = new Map<RecordData, RecordData>();
    for (const row of affected) {
      const item = batchResource(project, row);
      if ((item.folder || "") !== destination)
        changes.set(item, { ...item, folder: destination });
    }
    return updateBatchResources(project, changes);
  };
  const staged = patch(owner);
  if (staged === owner) return;
  const preserveDrafts =
    !binding && items.every((item) => item.kind === "http");
  await w.commitDirectoryOperation(
    owner,
    current,
    (url, snapshot) => {
      if (destination && !activeFolderPaths(snapshot).has(destination))
        throw Error("目标目录已变化，请重新选择");
      if (binding) {
        batchResource(snapshot, items[0]);
        return w.api(url + "/native-inheritance-edit", "POST", {
          configRevision: snapshot.configRevision ?? snapshot.revision,
          operation: { type: "move-request", requestId: items[0].id, parentId },
        });
      }
      const next = patch(snapshot);
      return next === snapshot
        ? null
        : w.api(url, "PUT", { ...next, history: [], runs: [] });
    },
    (saved) =>
      affected.every((item) => {
        const row = resource(saved, item);
        return row && (row.folder || "") === destination;
      }) &&
      (!binding ||
        saved.settings?.nativeInheritance?.bindings.some(
          (item: RecordData) =>
            item.requestId === items[0].id && item.parentId === parentId,
        )),
    preserveDrafts
      ? (_, saved) => {
          const {
            revision,
            configRevision,
            _diskFingerprint,
            updatedAt,
            history,
            runs,
          } = saved;
          return {
            ...staged,
            revision,
            configRevision,
            _diskFingerprint,
            updatedAt,
            history,
            runs,
          };
        }
      : undefined,
  );
}

const activeRows = (project: RecordData) =>
  workspaceTreeItems(project, "", "all").filter(
    (item: RecordData) => !item.deletedAt,
  );

function validateTrashIds(owner: RecordData, items: DirectorySelection[]) {
  const counts = new Map<string, number>();
  for (const item of activeRows(owner))
    counts.set(item.id, (counts.get(item.id) || 0) + 1);
  if (items.some((item) => counts.get(item.id) !== 1))
    throw Error("所选接口 ID 与其他资源重复，无法确认回收范围");
}

export async function recycleDirectorySelection(
  w: Workspace,
  intent: DirectoryStructureIntent,
  affected: DirectorySelection[],
  current: () => boolean,
) {
  const { owner, items } = intent;
  const graph = !!owner.settings?.nativeInheritance;
  if (!graph) validateTrashIds(owner, affected);
  const ids = items.map((item) => item.id);
  const expected = new Set(affected.map((item) => item.rowKey));
  await w.commitDirectoryOperation(
    owner,
    current,
    (url, snapshot) => {
      for (const item of items) batchResource(snapshot, item);
      if (!graph) validateTrashIds(snapshot, affected);
      const configRevision = snapshot.configRevision ?? snapshot.revision;
      return graph
        ? w.api(url + "/native-inheritance-edit", "POST", {
            configRevision,
            operation: { type: "recycle-requests", requestIds: ids },
          })
        : w.api(url + "/api-resource-trash", "POST", {
            configRevision,
            targetIds: ids,
            ...(ids.length > 1 ? { separateRows: true } : {}),
          });
    },
    (saved, snapshot) => {
      const remaining = new Set(
        activeRows(saved).map((item: RecordData) => item.kind + ":" + item.id),
      );
      const removed = activeRows(snapshot).filter(
        (item: RecordData) => !remaining.has(item.kind + ":" + item.id),
      );
      if (
        removed.length !== expected.size ||
        removed.some(
          (item: RecordData) => !expected.has(item.kind + ":" + item.id),
        )
      )
        return false;
      if (graph) return true;
      const previous = new Set(
        (snapshot.apiResourceTrash?.batches || []).map(
          (batch: RecordData) => batch.id,
        ),
      );
      const archived = new Set<string>();
      for (const batch of saved.apiResourceTrash?.batches || []) {
        if (previous.has(batch.id) || batch.restoredAt) continue;
        for (const id of batch.selectedTargetIds || []) archived.add(id);
        for (const item of batch.protocolDefinitions || [])
          archived.add(item.definition.id);
      }
      return ids.every((id) => archived.has(id));
    },
  );
}
