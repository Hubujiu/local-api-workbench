import {
  copyProjectData,
  sameProjectData,
} from "../../public/project-data-copy.js";
import { directoryResourceList } from "../../public/protocol-organization.js";
import { interfaceStatuses } from "../../public/interface-status-model.js";
import { normalizeInterfaceTags } from "../../public/resource-view.js";
import type { RecordData, Workspace } from "./workspace";

export const directoryMetadataActions = {
  status: { title: "修改状态", icon: "batch-status", receipt: "已修改状态" },
  "tag-add": { title: "增加标签", icon: "tag-add", receipt: "已增加标签" },
  "tag-remove": {
    title: "移除标签",
    icon: "tag-remove",
    receipt: "已删除标签",
  },
};

export type DirectoryMetadataAction = keyof typeof directoryMetadataActions;
export type DirectorySelection = {
  kind: string;
  id: string;
  rowKey: string;
  folder: string;
  name: string;
  tags: string[];
  nativeInheritance?: RecordData;
  graphqlEditorVersion?: number;
};
export type DirectoryBatchIntent = {
  action: DirectoryMetadataAction;
  owner: RecordData;
  items: DirectorySelection[];
};

export function batchMetadataChoices(
  intent: DirectoryBatchIntent,
): { value: string; label: string; color?: string }[] {
  const { owner, action, items } = intent;
  if (action === "status")
    return interfaceStatuses(owner.settings).map((status: RecordData) => ({
      value: String(status.id),
      label: String(status.name),
      color: status.color as string | undefined,
    }));
  const resources =
    action === "tag-add"
      ? [
          ...(owner.requests || []),
          ...(owner.protocols || []),
          ...(owner.settings?.grpcDefinitions || []),
          ...(owner.settings?.socketioDefinitions || []),
        ].filter((item) => !item.deletedAt)
      : items;
  const tags = new Set<string>(
    resources.flatMap((item) =>
      Array.isArray(item.tags)
        ? item.tags.filter((tag: unknown) => typeof tag === "string")
        : [],
    ),
  );
  return [...tags]
    .sort((a, b) => a.localeCompare(b, "zh-CN"))
    .map((value) => ({ value, label: value, color: undefined }));
}

export function batchResource(owner: RecordData, row: DirectorySelection) {
  const item = directoryResourceList(owner, row.kind).find(
    (entry: RecordData) => entry.id === row.id && !entry.deletedAt,
  );
  if (!item || (item.folder || "") !== (row.folder || ""))
    throw Error("勾选的接口已变化，请重新选择");
  return item as RecordData;
}

export function updateBatchResources(
  project: RecordData,
  changed: Map<RecordData, RecordData>,
) {
  if (!changed.size) return project;
  const update = (records: RecordData[] | undefined) =>
    records?.map((item) => changed.get(item) || item);
  const settings = { ...project.settings };
  if (settings.grpcDefinitions)
    settings.grpcDefinitions = update(settings.grpcDefinitions);
  if (settings.socketioDefinitions)
    settings.socketioDefinitions = update(settings.socketioDefinitions);
  return {
    ...project,
    requests: update(project.requests),
    protocols: update(project.protocols),
    settings,
  };
}

export async function saveDirectoryMetadata(
  w: Workspace,
  intent: DirectoryBatchIntent,
  values: readonly string[],
  current: () => boolean,
) {
  const { owner, items, action } = intent;
  if (!current() || !items.length || !values.length)
    throw Error("请重新选择要修改的接口和内容");
  const status = action === "status";
  const field = status ? "statusId" : "tags";
  const chosen = new Set(status ? values : normalizeInterfaceTags([...values]));
  const valuesFor = (value: unknown) => {
    if (status) return values[0];
    const tags = Array.isArray(value) ? value : [];
    const next = normalizeInterfaceTags(
      action === "tag-add"
        ? [...new Set([...tags, ...chosen])]
        : tags.filter((tag: string) => !chosen.has(tag)),
    );
    return sameProjectData(tags, next) ? value : next;
  };
  const patch = (project: RecordData) => {
    const changed = new Map<RecordData, RecordData>();
    const expected = new Map<string, unknown>();
    for (const row of items) {
      const item = batchResource(project, row);
      const value = valuesFor(item[field]);
      expected.set(row.rowKey, value);
      if (!sameProjectData(item[field], value))
        changed.set(item, { ...item, [field]: value });
    }
    const updated = updateBatchResources(project, changed);
    if (
      status &&
      updated !== project &&
      updated.settings.statuses === undefined
    )
      updated.settings.statuses = copyProjectData(
        interfaceStatuses(updated.settings),
      );
    return { updated, expected };
  };
  const staged = patch(owner).updated;
  let expected: Map<string, unknown>;
  await w.commitDirectoryOperation(
    owner,
    current,
    (url, snapshot) => {
      if (
        status &&
        !interfaceStatuses(snapshot.settings).some(
          (item: RecordData) => item.id === values[0],
        )
      )
        throw Error("选中的状态尚未保存或已删除");
      const write = patch(snapshot);
      expected = write.expected;
      if (write.updated === snapshot) return null;
      return w.api(url, "PUT", { ...write.updated, history: [], runs: [] });
    },
    (saved) =>
      items.every((row) =>
        sameProjectData(
          batchResource(saved, row)[field],
          expected.get(row.rowKey),
        ),
      ),
    (_, saved) => {
      const {
        revision,
        configRevision,
        _diskFingerprint,
        updatedAt,
        history,
        runs,
      } = saved;
      const settings = { ...staged.settings };
      if (status && settings.statuses === undefined && saved.settings?.statuses)
        settings.statuses = saved.settings.statuses;
      return {
        ...staged,
        settings,
        revision,
        configRevision,
        _diskFingerprint,
        updatedAt,
        history,
        runs,
      };
    },
  );
}
